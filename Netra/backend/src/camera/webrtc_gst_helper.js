#!/usr/bin/gjs
/*
 * NETRA WebRTC media worker.
 *
 * This file is intentionally JavaScript/GJS (not C++). Node.js owns the
 * application/API layer; GJS owns GObject/GStreamer callbacks that Node's
 * normal runtime does not expose safely.
 *
 * stdin/stdout are JSON-lines IPC with webrtcStream.js.
 */

const Gst = imports.gi.Gst;
const GstSdp = imports.gi.GstSdp;
const GstWebRTC = imports.gi.GstWebRTC;
const GstPbutils = imports.gi.GstPbutils;
const GLib = imports.gi.GLib;
const Gio = imports.gi.Gio;
const ByteArray = imports.byteArray;

Gst.init(null);

let pipeline = null;
let webrtc = null;
let loop = GLib.MainLoop.new(null, false);

function emitMessage(message) {
    print(JSON.stringify(message));
}

function sendStatus(status, message) {
    emitMessage({ type: 'status', status, message });
}

let negotiating = false;
let offerSent = false;
let lastConnectionState = null;

// GstWebRTCPeerConnectionState: NEW=0, CONNECTING=1, CONNECTED=2,
// DISCONNECTED=3, FAILED=4, CLOSED=5
const CONNECTION_STATE_NAMES = {
    0: 'new', 1: 'connecting', 2: 'connected',
    3: 'disconnected', 4: 'failed', 5: 'closed'
};

// GstWebRTCICEGatheringState: NEW=0, GATHERING=1, COMPLETE=2
const ICE_GATHERING_COMPLETE = 2;

function onNegotiationNeeded(element) {
    printerr('[trace] onNegotiationNeeded entered');

    if (negotiating) {
        return;
    }
    negotiating = true;

    try {
        const promise = Gst.Promise.new();

        printerr('[trace] about to emit create-offer');

        element.emit(
            'create-offer',
            null,
            promise
        );

        printerr('[trace] create-offer emitted, calling promise.wait()');

        promise.wait();

        printerr('[trace] promise.wait() returned');

        const reply = promise.get_reply();

        if (!reply) {
            throw new Error('No promise reply from create-offer');
        }

        const offer = reply.get_value('offer');

        if (!offer) {
            throw new Error('No offer in promise reply');
        }

        const localPromise = Gst.Promise.new();

        webrtc.emit(
            'set-local-description',
            offer,
            localPromise
        );

        localPromise.interrupt();

        printerr('[trace] set-local-description done, negotiation body complete');

        // NOTE: We do NOT emit the offer here. 'on-ice-candidate' cannot be
        // safely connected in this environment (libnice fires it from a
        // background thread, which crashes gjs the same way
        // 'on-negotiation-needed' and the promise change-func did). Instead
        // we wait for ICE gathering to fully complete via polling (see
        // pollWebrtcState below), then send the complete SDP - including
        // all candidates - as a single non-trickled offer.

        negotiating = false;
    } catch (e) {
        negotiating = false;
        sendStatus(
            'ERROR',
            `WebRTC negotiation failed: ${e}`
        );
    }
}

function pollWebrtcState() {
    if (!webrtc) {
        return GLib.SOURCE_REMOVE;
    }

    try {
        const connState = webrtc.get_property('connection-state');
        printerr(`[trace] poll: connState=${connState}`);

        if (connState !== undefined && connState !== lastConnectionState) {
            lastConnectionState = connState;

            emitMessage({
                type: 'connection',
                state: CONNECTION_STATE_NAMES[connState] || String(connState)
            });
        }

        if (!offerSent) {
            const gatherState = webrtc.get_property('ice-gathering-state');
            printerr(`[trace] poll: gatherState=${gatherState}`);

            if (gatherState === ICE_GATHERING_COMPLETE) {
                const localDesc = webrtc.get_property('local-description');

                if (localDesc) {
                    const sdp = localDesc.sdp.as_text();

                    emitMessage({
                        type: 'offer',
                        sdp
                    });

                    offerSent = true;
                }
            }
        }
    } catch (e) {
        sendStatus(
            'ERROR',
            `Polling WebRTC state failed: ${e}`
        );
    }

    return GLib.SOURCE_CONTINUE;
}

function parseRemoteSdp(sdpText) {
    const resultAndMessage =
        GstSdp.sdp_message_new();

    const sdpMessage = resultAndMessage[1];

    const result =
        GstSdp.sdp_message_parse_buffer(
            ByteArray.fromString(sdpText),
            sdpMessage
        );

    if (result !== GstSdp.SDPResult.OK) {
        throw new Error(
            `Invalid SDP: ${result}`
        );
    }

    return sdpMessage;
}

function handleMessage(msg) {
    if (!webrtc || !msg) {
        return;
    }

    if (msg.type === 'answer') {

        const sdp = parseRemoteSdp(
            msg.sdp
        );

        const answer =
            GstWebRTC.WebRTCSessionDescription.new(
                GstWebRTC.WebRTCSDPType.ANSWER,
                sdp
            );

        const promise = Gst.Promise.new();

        webrtc.emit(
            'set-remote-description',
            answer,
            promise
        );

        promise.interrupt();

        sendStatus(
            'CONNECTED',
            'WebRTC remote description accepted'
        );

    } else if (msg.type === 'ice') {

        webrtc.emit(
            'add-ice-candidate',
            Number(msg.sdpMLineIndex),
            msg.candidate
        );

    } else if (msg.type === 'stop') {

        shutdown();
    }
}

function readStdin(channel, _condition) {
    try {
        const result = channel.read_line();

        if (result[0] !== GLib.IOStatus.NORMAL &&
            result[0] !== GLib.IOStatus.EOF) {
            return true;
        }

        const line = result[1];

        if (line) {
            const trimmed = line.trim();

            if (trimmed) {
                handleMessage(
                    JSON.parse(trimmed)
                );
            }
        }

        return result[0] !== GLib.IOStatus.EOF;

    } catch (e) {
        sendStatus(
            'ERROR',
            `Signaling IPC error: ${e}`
        );

        return true;
    }
}

function escapePipelineValue(value) {
    return String(value)
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"');
}

// RTP encoding-name -> (depayloader factory, parser factory). A camera's
// codec isn't known statically -- some send H264, some (like newer ONVIF
// cameras) send H265/HEVC -- so it's detected once up front via a
// synchronous GstDiscoverer probe (see detectCodec below) rather than
// hardcoded, and the matching pair is spliced into the pipeline string.
// nvv4l2decoder itself needs no change: it auto-negotiates from whichever
// parser's caps it receives. The WebRTC OUTPUT side always re-encodes to
// H264 for browser compatibility regardless of the source codec.
const ENCODING_ELEMENTS = {
    H264: { depay: 'rtph264depay', parse: 'h264parse' },
    H265: { depay: 'rtph265depay', parse: 'h265parse' },
};
const DEFAULT_ENCODING = 'H264';

// Synchronously probes the RTSP source's actual video codec before the main
// pipeline is built. This blocks the calling (main) thread for up to
// `timeoutSeconds` -- deliberately a plain blocking call and not a signal
// callback, since this file's existing 'on-negotiation-needed'/
// 'on-ice-candidate'/'notify::connection-state' comments document that a
// GStreamer/libnice callback firing from a background thread crashes gjs on
// this device. A live RTSP source never reaches EOS, so GstDiscoverer always
// consumes the full timeout (confirmed on-device: result is TIMEOUT, not OK,
// even once valid caps were already found) -- timeoutSeconds is kept short
// to bound that one-time added latency per camera connection.
function detectCodec(rtspUrl, username, password, timeoutSeconds) {
    let discoveryUri = rtspUrl;
    if (username) {
        const encUser = encodeURIComponent(username);
        const encPass = password ? encodeURIComponent(password) : '';
        discoveryUri = rtspUrl.replace(
            /^(rtsps?:\/\/)/,
            password ? `$1${encUser}:${encPass}@` : `$1${encUser}@`
        );
    }

    let info;
    try {
        const discoverer = GstPbutils.Discoverer.new(timeoutSeconds * Gst.SECOND);
        info = discoverer.discover_uri(discoveryUri);
    } catch (e) {
        printerr(`[trace] codec discovery failed, defaulting to ${DEFAULT_ENCODING}: ${e}`);
        return DEFAULT_ENCODING;
    }

    const videoStreams = info.get_video_streams ? info.get_video_streams() : [];
    if (!videoStreams || videoStreams.length === 0) {
        printerr(`[trace] codec discovery found no video stream, defaulting to ${DEFAULT_ENCODING}`);
        return DEFAULT_ENCODING;
    }

    const structureName = videoStreams[0].get_caps().get_structure(0).get_name();
    if (structureName === 'video/x-h265') {
        printerr('[trace] codec discovery: H265');
        return 'H265';
    }
    if (structureName === 'video/x-h264') {
        printerr('[trace] codec discovery: H264');
        return 'H264';
    }
    printerr(`[trace] codec discovery: unrecognized ${structureName}, defaulting to ${DEFAULT_ENCODING}`);
    return DEFAULT_ENCODING;
}

function buildPipeline(
    rtspUrl,
    username,
    password,
    encoding
) {
    const location =
        escapePipelineValue(rtspUrl);

    const user =
        username
            ? ` user-id="${escapePipelineValue(username)}"`
            : '';

    const pass =
        password
            ? ` user-pw="${escapePipelineValue(password)}"`
            : '';

    const { depay, parse } = ENCODING_ELEMENTS[encoding] || ENCODING_ELEMENTS[DEFAULT_ENCODING];

    return `
        webrtcbin name=webrtc bundle-policy=max-bundle latency=0

        rtspsrc
            location="${location}"${user}${pass}
            latency=80
            drop-on-latency=true
            protocols=tcp
        !

        ${depay}
        !

        ${parse}
        !

        nvv4l2decoder
        !

        video/x-raw(memory:NVMM),format=NV12
        !

        nvv4l2h264enc
            bitrate=4000000
            insert-sps-pps=true
            iframeinterval=30
            num-B-Frames=0
            maxperf-enable=true
        !

        h264parse
        !

        rtph264pay
            pt=96
            config-interval=-1
            aggregate-mode=zero-latency
        !

        application/x-rtp,
            media=video,
            encoding-name=H264,
            payload=96,
            clock-rate=90000
        !

        webrtc.sink_0
    `;
}

function start(
    rtspUrl,
    username,
    password
) {
    try {

        const encoding = detectCodec(rtspUrl, username, password, 3);

        pipeline =
            Gst.parse_launch(
                buildPipeline(
                    rtspUrl,
                    username,
                    password,
                    encoding
                )
            );

        webrtc =
            pipeline.get_by_name(
                'webrtc'
            );

        if (!webrtc) {
            throw new Error(
                'webrtcbin was not created'
            );
        }

        // NOTE: We deliberately do NOT connect to 'on-negotiation-needed',
        // 'on-ice-candidate', or 'notify::connection-state'. All three fire
        // from GStreamer/libnice worker threads on this device, and gjs
        // blocks (or previously crashed via stack overflow on) any JS
        // callback invoked from a non-main thread - confirmed by testing.
        // Negotiation is triggered manually via timer below, and state/ICE
        // completion are detected by polling properties from the main
        // thread instead (see pollWebrtcState).

        const state =
            pipeline.set_state(
                Gst.State.PLAYING
            );

        if (
            state ===
            Gst.StateChangeReturn.FAILURE
        ) {
            throw new Error(
                'Failed to start GStreamer pipeline'
            );
        }

        sendStatus(
            'CONNECTING',
            `RTSP (${encoding}) + NVDEC + NVENC + WebRTC pipeline started`
        );

        // Manually trigger negotiation after a short delay instead of
        // relying on the 'on-negotiation-needed' signal (see note above).
        GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            2000,
            function() {
                printerr('[trace] negotiation timer fired');
                onNegotiationNeeded(webrtc);
                return GLib.SOURCE_REMOVE;
            }
        );

        // Poll connection-state / ice-gathering-state from the main thread
        // instead of connecting signals for them (see note above).
        GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            250,
            pollWebrtcState
        );

    } catch (e) {

        sendStatus(
            'ERROR',
            String(e)
        );

        shutdown();
    }
}

function shutdown() {

    if (pipeline) {

        pipeline.set_state(
            Gst.State.NULL
        );

        pipeline = null;
        webrtc = null;
    }

    sendStatus(
        'STOPPED',
        'WebRTC media pipeline stopped'
    );

    loop.quit();
}

function main() {

    const args = ARGV;

    if (args.length < 1) {

        sendStatus(
            'ERROR',
            'Missing RTSP URL'
        );

        return;
    }

    const rtspUrl = args[0];
    const username = args[1] || null;
    const password = args[2] || null;

    /*
     * Jetson's GJS/Glib version supports io_add_watch(),
     * but not GLib.unix_fd_add().
     *
     * Watch the UnixInputStream and use DataInputStream
     * to read JSON lines from stdin.
     */

    const stdinChannel =
    GLib.IOChannel.unix_new(0);

stdinChannel.set_encoding('UTF-8');

GLib.io_add_watch(
    stdinChannel,
    GLib.PRIORITY_DEFAULT,
    GLib.IOCondition.IN |
    GLib.IOCondition.HUP,
    readStdin
);

    start(
        rtspUrl,
        username,
        password
    );

    loop.run();
}

main();
