import { Component, EventEmitter, Inject, OnDestroy, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { Subscription } from 'rxjs';
import { CameraService } from 'src/app/Service/camera.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';


export const channelLengthValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const from = Number(group.get('from')?.value);
  const to = Number(group.get('to')?.value);
  const lengthRaw = group.get('length')?.value;
  const length = lengthRaw === '' || lengthRaw === null || lengthRaw === undefined ? null : Number(lengthRaw);

  if (isNaN(from) || isNaN(to) || length === null || isNaN(length)) return null;

  if (from < 0) {
    return { fromInvalid: true };
  }

  if (from >= length) {
    return { fromOutOfRange: true };
  }

  if (to > length) {
    return { toInvalid: true };
  }

  if (from >= to) {
    return { rangeInvalid: true };
  }

  return null;
};

@Component({
  selector: 'app-update-camera-mapping',
  templateUrl: './update-camera-mapping.component.html',
  styleUrls: ['./update-camera-mapping.component.scss']
})
export class UpdateCameraMappingComponent implements OnInit, OnDestroy {
  @Output() saveClicked = new EventEmitter<void>();

  deviceForm: FormGroup;
  isDTS = false;
  isEdit = false;

  deviceTypes: Array<{ id: number; name: string }> = [];
  deviceList: any[] = [];
  deviceNames: Array<{ id: number; name: string }> = [];
  channels: any[] = [];
  cameras: Array<{ id: number; name: string; presets: any[],ptz:boolean, isFromNvr: boolean }> = [];
  availablePresets: Array<{ id: any; name: string }> = [];
nvrPtzRestrictedMessage = false;
nvrPtzMessageText = 'Fetching presets for PTZ cameras is restricted through NVR';
  editId: any;
  private subscriptions = new Subscription();
  private deviceNameSubscribed = false;

  constructor(
    private fb: FormBuilder,
    private cameraService: CameraService,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialog: MatDialog
  ) {
    this.deviceForm = this.fb.group(
      {
        deviceType: ['', Validators.required],
        deviceName: ['', Validators.required],
        channel: [''],
        length: [{ value: '', disabled: true }],
        from: [''],
        to: [''],
        camera: ['', Validators.required],
        preset: ['', Validators.required]
      }
    
    );
  }

  ngOnInit(): void {
    this.getDeviceTypes();

    // Load cameras and when cameras are ready, if edit -> patch data
    const camSub = this.cameraService.getCamera().subscribe((res: any) => {
      if (res?.success) {
        // flatten into camera entries (keep presets)
        this.cameras = res.data.flatMap((device: any) =>
          (device.Cameras || []).map((cam: any) => ({
            id: cam.id,
            name:
              device.type?.toLowerCase() === 'nvr'
                ? `${device.name}/${cam.name}`
                : cam.name,
            presets: cam.CameraPresets || [],
            ptz: cam.ptz || false  ,
             isFromNvr: device.type?.toLowerCase() === 'nvr'
          }))
        );

        // subscribe to camera select changes (once)
        if (!this.subscriptions.closed) {
        
          const vSub = this.deviceForm.get('camera')?.valueChanges.subscribe((selectedCameraId: number) => {
            const selectedCam = this.cameras.find(c => c.id === selectedCameraId);
          
            this.availablePresets = selectedCam?.presets.map((p: any) => ({
              id: p.id,
              name: p.presetName
            })) || [];
           
            if (selectedCam && selectedCam.presets && selectedCam.presets.length > 0) {
              this.deviceForm.get('preset')?.enable();
              this.deviceForm.get('preset')?.setValidators([Validators.required]);
            } else {
              this.deviceForm.get('preset')?.reset();
              this.deviceForm.get('preset')?.disable();
              this.deviceForm.get('preset')?.clearValidators();
            }
          
            this.deviceForm.get('preset')?.updateValueAndValidity();
              if (selectedCam?.isFromNvr && selectedCam?.ptz) {
    this.nvrPtzRestrictedMessage = true;
  } else {
    this.nvrPtzRestrictedMessage = false;
  }
          });
          


          if (vSub) this.subscriptions.add(vSub);
        }

        // If dialog opened in edit mode, patch values now that cameras exist
        if (this.data?.type === 'edit' && this.data.editData) {
          this.isEdit = true;
          this.editId = this.data.editData.id;
          this.patchFormWithData(this.data.editData);
        }
      }
    });
    this.subscriptions.add(camSub);
  }

  // ---------- Helper / API methods ----------
  getDeviceTypes() {
    const s = this.cameraService.listDeviceType().subscribe((response: any) => {
      if (response?.success) {
        this.deviceList = response.data;
        // Normalize unique device types (id + name)
        this.deviceTypes = response.data.map((d: any) => ({ id: d.id, name: d.name }));
      }
    });
    this.subscriptions.add(s);
  }

  getDTSDevices() {
    const s = this.cameraService.getDTSDevices().subscribe((res: any) => {
      if (res?.success) {
        this.deviceNames = res.data.map((d: any) => ({ id: d.id, name: d.dtsName }));

        // subscribe to deviceName changes once
        if (!this.deviceNameSubscribed) {
          const sub = this.deviceForm.get('deviceName')?.valueChanges.subscribe((selectedId) => {
            if (selectedId) {
              // reset channel-related fields when device changes
              this.deviceForm.patchValue({ channel: '', from: '', to: '', length: '' }, { emitEvent: false });

              // ensure validators for DTS channel fields
              this.deviceForm.get('channel')?.setValidators([Validators.required]);
              this.deviceForm.get('from')?.setValidators([Validators.required]);
              this.deviceForm.get('to')?.setValidators([Validators.required]);

              this.deviceForm.get('channel')?.updateValueAndValidity();
              this.deviceForm.get('from')?.updateValueAndValidity();
              this.deviceForm.get('to')?.updateValueAndValidity();

              this.getDTSChannels(selectedId);
            }
          });
          if (sub) this.subscriptions.add(sub);
          this.deviceNameSubscribed = true;
        }
      }
    });
    this.subscriptions.add(s);
  }

  getDTSChannels(selectedId: any) {
    const dtsId = Number(selectedId);
    const s = this.cameraService.getChannels({ deviceId: dtsId }).subscribe((res: any) => {
      if (res?.success) {
        this.channels = res.data;
      }
    });
    this.subscriptions.add(s);
  }

  getSmokeDevices() {
    const s = this.cameraService.getSmokeDevices().subscribe((res: any) => {
      if (res?.success) {
        // flatten all smoke sensors in panels
        this.deviceNames = res.data.flatMap((panel: any) =>
          (panel.sensors || [])
            .filter((s: any) => s.sensorType?.toLowerCase() === 'smoke')
            .map((s: any) => ({ id: s.id, name: s.name }))
        );
      }
    });
    this.subscriptions.add(s);
  }

  getHumidityDevices() {
    const s = this.cameraService.getHumidityDevices().subscribe((res: any) => {
      if (res?.success) {
        this.deviceNames = res.data.map((d: any) => ({ id: d.id, name: d.name }));
      }
    });
    this.subscriptions.add(s);
  }

  // ---------- UI handlers ----------
  onDeviceTypeChange(event: Event) {
    const selectedId = Number((event.target as HTMLSelectElement).value);
    const selectedType = this.deviceTypes.find(type => type.id === selectedId);
    const selectedName = (selectedType?.name || '').trim().toLowerCase();
  
    this.isDTS = selectedName === 'dts';
  
    // Reset channel fields
    this.deviceForm.patchValue({ channel: '', length: '', from: '', to: '' });
  
    if (this.isDTS) {
      // Add validators for DTS only
      this.deviceForm.get('channel')?.setValidators([Validators.required]);
      this.deviceForm.get('from')?.setValidators([Validators.required]);
      this.deviceForm.get('to')?.setValidators([Validators.required]);
      this.deviceForm.setValidators(channelLengthValidator); // ✅ apply group-level validator
    } else {
      // Clear validators for non-DTS devices
      this.clearChannelValidators();
    }
  
    this.deviceForm.updateValueAndValidity();
  
    // Load device list by type
    if (selectedName === 'dts') {
      this.getDTSDevices();
    } else if (selectedName.includes('smoke')) {
      this.getSmokeDevices();
    } else if (selectedName.includes('humidity')) {
      this.getHumidityDevices();
    }
  }
  

  onChannelChange(event: Event) {
    const selectedChannelId = Number((event.target as HTMLSelectElement).value);

    this.deviceForm.patchValue({ length: '', from: '', to: '' });

    const selectedChannel = this.channels.find(ch => ch.id === selectedChannelId);
    if (selectedChannel) {
      this.deviceForm.patchValue({ length: selectedChannel.channelLength });
      console.log('channel length:', selectedChannel.channelLength);
      // Re-run group validators
      this.deviceForm.updateValueAndValidity();
    }
  }

  preventNegativeInput(event: KeyboardEvent) {
    // prevent negative sign and 'e' from number inputs
    if (event.key === '-' || event.key === 'e' || event.key === 'E') {
      event.preventDefault();
    }
  }

  // ---------- Patch form when editing ----------
  patchFormWithData(editData: any) {
    const data = editData.originalData || editData;
    const deviceTypeId = data.deviceTypeId;
    const typeName = (data.DeviceType?.name || '').toLowerCase().replace(/\s/g, '');
  
    // Always patch device type first
    this.deviceForm.patchValue({ deviceType: deviceTypeId });
  
    if (typeName === 'dts') {
      this.isDTS = true;
      this.deviceForm.setValidators(channelLengthValidator);
      this.deviceForm.get('channel')?.setValidators([Validators.required]);
      this.deviceForm.get('from')?.setValidators([Validators.required]);
      this.deviceForm.get('to')?.setValidators([Validators.required]);
      this.deviceForm.updateValueAndValidity();
  
      const selectedDeviceId = data.deviceId;
      const selectedChannelId = data.channelId;
  
      this.cameraService.getDTSDevices().subscribe((res: any) => {
        if (res.success) {
          this.deviceNames = res.data.map((d: any) => ({ id: d.id, name: d.dtsName }));
  
          this.deviceForm.patchValue({ deviceName: selectedDeviceId });
  
          this.cameraService.getChannels({ deviceId: selectedDeviceId }).subscribe((resCh: any) => {
            if (resCh.success) {
              this.channels = resCh.data;
  
              const channelLength = this.channels.find(ch => ch.id === selectedChannelId)?.channelLength || '';
              this.deviceForm.patchValue({
                channel: selectedChannelId,
                from: data.fromLength ?? '',
                to: data.toLength ?? '',
                length: channelLength
              }, { emitEvent: false });
            }
          });
        }
      });
    } else if (typeName === 'humiditysensor') {
      this.clearChannelValidators();
      this.cameraService.getHumidityDevices().subscribe((res: any) => {
        if (res.success) {
          this.deviceNames = res.data.map((d: any) => ({ id: d.id, name: d.name }));
  
          this.deviceForm.patchValue({ deviceName: data.humiditysensorId });
        }
      });
    } else if (typeName === 'smokesensor') {
      this.clearChannelValidators();
      this.cameraService.getSmokeDevices().subscribe((res: any) => {
        if (res.success) {
          this.deviceNames = res.data.flatMap((panel: any) =>
            (panel.sensors || [])
              .filter((s: any) => s.sensorType?.toLowerCase() === 'smoke')
              .map((s: any) => ({ id: s.id, name: s.name }))
          );
  
          this.deviceForm.patchValue({ deviceName: data.smokeSensorId });
        }
      });
    }
  
    const tryPatchCamera = () => {
      if (this.cameras.length > 0) {
        const selectedCam = this.cameras.find(c => c.id === data.cameraId);
        this.availablePresets = selectedCam?.presets.map((p: any) => ({ id: p.id, name: p.presetName })) || [];
    
        if (selectedCam && selectedCam.presets && selectedCam.presets.length > 0) {
          this.deviceForm.get('preset')?.enable();
          this.deviceForm.get('preset')?.setValidators([Validators.required]);
        } else {
          this.deviceForm.get('preset')?.reset();
          this.deviceForm.get('preset')?.disable();
          this.deviceForm.get('preset')?.clearValidators();
        }
    
        this.deviceForm.get('preset')?.updateValueAndValidity();
    
        this.deviceForm.patchValue({
          camera: data.cameraId,
          preset: data.cameraPresetId ?? ''
        }, { emitEvent: false });
      } else {
        setTimeout(tryPatchCamera, 100);
      }
    };
    
    tryPatchCamera();
  }
  
  

  private clearChannelValidators() {
    this.deviceForm.get('channel')?.clearValidators();
    this.deviceForm.get('from')?.clearValidators();
    this.deviceForm.get('to')?.clearValidators();
    this.deviceForm.clearValidators();   
  
    this.deviceForm.get('channel')?.updateValueAndValidity();
    this.deviceForm.get('from')?.updateValueAndValidity();
    this.deviceForm.get('to')?.updateValueAndValidity();
    this.deviceForm.updateValueAndValidity();
  }
  
  onSubmit() {
    this.deviceForm.markAllAsTouched();
    this.deviceForm.updateValueAndValidity();

    if (this.deviceForm.invalid) {
      console.log('Form invalid:', this.deviceForm.value, this.deviceForm.errors);
     
      return;
    }

    const formValue = this.deviceForm.getRawValue();
    const deviceTypeId = Number(formValue.deviceType);
    const selectedDeviceTypeName = this.deviceTypes.find(t => t.id === deviceTypeId)?.name?.toLowerCase().replace(/\s/g, '') ?? '';
    const selectedCam = this.cameras.find(c => c.id === Number(formValue.camera));
    const payload: any = {
      cameraId: Number(formValue.camera),
      cameraPresetId: selectedCam && selectedCam.presets && selectedCam.presets.length > 0
      ? Number(formValue.preset)
      : null, 
      deviceTypeId: deviceTypeId
    };

    if (selectedDeviceTypeName === 'dts') {
      payload.deviceId = Number(formValue.deviceName);
      payload.fromLength = parseFloat(formValue.from);
      payload.toLength = parseFloat(formValue.to);
      payload.channelId = Number(formValue.channel);
    } else if (selectedDeviceTypeName === 'humiditysensor' || selectedDeviceTypeName === 'humidity sensor') {
      payload.humiditysensorId = Number(formValue.deviceName);
      payload.smokeSensorId = null;
      payload.deviceId = null;
      payload.channelId = null;
      payload.fromLength=null;
      payload.toLength=null;
    } else if (selectedDeviceTypeName === 'smokesensor' || selectedDeviceTypeName === 'smoke sensor') {
      payload.smokeSensorId = Number(formValue.deviceName);
      payload.fromLength = null;
      payload.toLength = null;
      payload.humiditysensorId = null;
      payload.deviceId = null;
      payload.channelId = null;
      payload.fromLength=null;
      payload.toLength=null;
    } else {
      console.warn('Unknown device type on submit:', selectedDeviceTypeName);
    }

    if (this.isEdit) {
      payload.id = this.editId;
      const s = this.cameraService.editCameraMapping(payload).subscribe(
        (response: any) => this.setResponseStatusMessage(response),
        (err) => {
          this.dialog.open(FailurestatusComponent, {
            width: '25%',
            data: { flag: true, msg:err.message },
            disableClose: true
          });
        }
      );
      this.subscriptions.add(s);
    } else {
      const s = this.cameraService.addCameraMapping(payload).subscribe(
        (response: any) => this.setResponseStatusMessage(response),
        (err) => {
          this.dialog.open(FailurestatusComponent, {
            width: '25%',
            data: { flag: true, msg: err.message },
            disableClose: true
          });
        }
      );
      this.subscriptions.add(s);
    }
  }

  onCancel() {
    this.dialog.closeAll();
  }

  setResponseStatusMessage(response: any) {
    if (response?.success) {
      this.dialog.open(SuccessmessageComponent, {
        width: '25%',
        height: 'auto',
        data: { flag: true, msg: response.message },
        disableClose: true
      });
      this.saveClicked.emit();
      setTimeout(() => this.dialog.closeAll(), 1200);
    } else {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: { flag: true, msg: response?.message ?? 'Something went wrong' },
        disableClose: true
      });
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
  onPresetClick() {
    const selectedCameraId = this.deviceForm.get('camera')?.value;
    const selectedCam = this.cameras.find(c => c.id === selectedCameraId);
    
  
    if (!selectedCam) return; 
  if (selectedCam.isFromNvr && selectedCam.ptz) {
    this.nvrPtzRestrictedMessage = true;
    return;
  }
  this.nvrPtzRestrictedMessage = false;
    this.cameraService.syncPresets({ id: selectedCam.id }).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.cameraService.getCamera().subscribe((camRes: any) => {
            if (camRes?.success) {
              this.cameras = camRes.data.flatMap((device: any) =>
                (device.Cameras || []).map((cam: any) => ({
                  id: cam.id,
                  name: device.type?.toLowerCase() === 'nvr'
                    ? `${device.name}/${cam.name}`
                    : cam.name,
                  presets: cam.CameraPresets || [],
                  ptz: cam.ptz || false
                }))
              );
  
              const updatedCam = this.cameras.find(c => c.id === selectedCameraId);
              this.availablePresets = updatedCam?.presets.map((p: any) => ({
                id: p.id,
                name: p.presetName
              })) || [];
  
              if (updatedCam && updatedCam.presets.length > 0) {
                this.deviceForm.get('preset')?.enable();
                this.deviceForm.get('preset')?.setValidators([Validators.required]);
              } else {
                this.deviceForm.get('preset')?.reset();
                this.deviceForm.get('preset')?.disable();
                this.deviceForm.get('preset')?.clearValidators();
              }
              this.deviceForm.get('preset')?.updateValueAndValidity();
            }
          });
        }
      },
      error: (err) => {
        console.error('Sync presets failed:', err);
      }
    });
  }
  
}
