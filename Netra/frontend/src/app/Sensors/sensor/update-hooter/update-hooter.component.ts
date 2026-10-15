import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { SensorService } from 'src/app/Service/sensor.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
function ipValidator(control: any) {
  const ipRegex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  return ipRegex.test(control.value) ? null : { invalidIP: true };
}
export interface DTS {
  port: string;
  createdAt: string;
  id: any;
  dtsName: string;
  channelCount: number;
  totalZoneCount: number;
  status: string;
  imageUrl: string | null;
  connectionType: string;
  ipAddress: string;
  slaveId: number | null;
  com: string | null;
}
export interface Channel {
  channelName: any;
  id: any;
}
@Component({
  selector: 'app-update-hooter',
  templateUrl: './update-hooter.component.html',
  styleUrls: ['./update-hooter.component.scss']
})
export class UpdateHooterComponent implements OnInit {
  @Output() saveClicked = new EventEmitter<any>();

  hooterForm!: FormGroup;

  deviceTypes = ['DTS', 'Smoke Sensor', 'Humidity Sensor'];

  saveErrorMsg: string = '';

  deviceNames: any[] = [];
  title = "Update Hooter";

  channels: any[] = [];
  zones: any[] = [];
  showDtsFields = false;

  hooterDevices: any[] = [];
  isEditMode: boolean = false;
  editIndex: any = null;
  deviceId: any;
  dtsName: null | undefined;
  channelId: any;
  channelName: any;
  DTSlist: DTS[] = [];
  Channelist: Channel[] = [];
  smokeSensors: any[] = [];
  humiditySensors: any[] = [];
  constructor(private fb: FormBuilder, private dtsService: DtsManagementService,
    private sensorService: SensorService, private dialog: MatDialog,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) { }

  ngOnInit() {

    this.hooterForm = this.fb.group({
      hooterName: ['', Validators.required],
      ipAddress: ['', [Validators.required, ipValidator]],
      deviceType: ['', Validators.required],
      deviceName: ['', Validators.required],
      channelId: [''],
      zoneId: ['']
    });
    console.log(this.data.data)
    if (this.data?.type === 'edit') {

      this.isEditMode = true;

      const editData = this.data.data;

      this.hooterForm.patchValue({
        hooterName: editData.name,
        ipAddress: editData.ipAddress
      });

      this.populateDevices(editData);
      if (this.hooterDevices.length) {
        this.loadDeviceToForm(this.hooterDevices[0]);
      }
    }
  }
  loadDeviceToForm(device: any) {

    this.hooterForm.patchValue({
      deviceType: device.deviceType
    });

    this.onDeviceTypeChange();

    setTimeout(() => {

      // -------- DTS --------
      if (device.deviceType === 'DTS') {

        this.dtsService.GetData().subscribe((response: any) => {

          this.DTSlist = response.data;

          const selectedDts = this.DTSlist.find(d => d.id === device.deviceId);

          if (selectedDts) {

            this.hooterForm.patchValue({
              deviceName: selectedDts
            });

this.selectDts(selectedDts, device);
            setTimeout(() => {

              const selectedChannel = this.Channelist.find(
                ch => ch.id === device.channelId
              );

              if (selectedChannel) {

                this.hooterForm.patchValue({
                  channelId: selectedChannel
                });

                this.selectChannel(selectedChannel,device);

                setTimeout(() => {

                  const selectedZone = this.zones.find(
                    z => z.id === device.zoneId
                  );

                  if (selectedZone) {
                    this.hooterForm.patchValue({
                      zoneId: selectedZone
                    });
                  }

                }, 200);

              }

            }, 200);

          }

        });

      }

      // -------- Smoke Sensor --------
      if (device.deviceType === 'Smoke Sensor') {

        this.sensorService.getsmokesensorlist().subscribe((res: any) => {

          this.smokeSensors = res.data;
          this.deviceNames = this.smokeSensors.flatMap((d: any) => d.sensors);

          const selected = this.deviceNames.find(d => d.id === device.id);

          if (selected) {
            this.hooterForm.patchValue({
              deviceName: selected
            });
          }

        });

      }

      // -------- Humidity Sensor --------
      if (device.deviceType === 'Humidity Sensor') {

        this.sensorService.gethumiditylist().subscribe((res: any) => {

          this.humiditySensors = res.data;
          this.deviceNames = this.humiditySensors;

          const selected = this.deviceNames.find(d => d.id === device.id);

          if (selected) {
            this.hooterForm.patchValue({
              deviceName: selected
            });
          }

        });

      }

    }, 200);

  }

  populateDevices(data: any) {

    const mappings = data.HooterMappings;

    mappings.forEach((map: any) => {

      let dts: any = null;
      let channel: any = null;
      let zone: any = null;

      // DTS only
      if (map.deviceId && map.Dt) {
        dts = {
          id: map.Dt.id,
          name: map.Dt.dtsName
        };
      }

      // Channel level
      if (map.channelId && map.Channel) {

        channel = {
          id: map.Channel.id,
          name: map.Channel.channelName
        };

        if (map.Channel.Dt) {
          dts = {
            id: map.Channel.Dt.id,
            name: map.Channel.Dt.dtsName
          };
        }
      }

      // Zone level
      if (map.zoneId && map.Zone) {

        zone = {
          id: map.Zone.id,
          name: map.Zone.zoneName
        };

        if (map.Zone.Channel) {

          channel = {
            id: map.Zone.Channel.id,
            name: map.Zone.Channel.channelName
          };

          if (map.Zone.Channel.Dt) {
            dts = {
              id: map.Zone.Channel.Dt.id,
              name: map.Zone.Channel.Dt.dtsName
            };
          }
        }
      }

      // Smoke Sensor
      if (map.smokeSensorId && map.SmokeSensor) {
        this.hooterDevices.push({
          deviceType: 'Smoke Sensor',
          id: map.SmokeSensor.id,
          deviceName: map.SmokeSensor.name,
          channelName: '',
          zoneName: ''
        });
        return;
      }

      // Humidity Sensor
      if (map.humiditySensorId && map.HumiditySensor) {
        this.hooterDevices.push({
          deviceType: 'Humidity Sensor',
          id: map.HumiditySensor.id,
          deviceName: map.HumiditySensor.name,
          channelName: '',
          zoneName: ''
        });
        return;
      }

      // DTS row
      if (dts || channel || zone) {
        this.hooterDevices.push({
          deviceType: 'DTS',
          deviceId: dts?.id,
          channelId: channel?.id,
          zoneId: zone?.id,
          deviceName: dts?.name,
          channelName: channel?.name,
          zoneName: zone?.name
        });
      }

    });

  }
  onDeviceTypeChange() {

    const type = this.hooterForm.value.deviceType;

    this.showDtsFields = type === 'DTS';

    this.channelName = '';
    this.Channelist = [];
    this.zones = [];
     this.hooterForm.patchValue({
    deviceName: null,
    channelId: null,
    zoneId: null
  });

    if (type === 'DTS') {
      this.onGetDtslist();
    }
    else if (type === 'Smoke Sensor') {
      this.getsmokesensorlist();
    }
    else if (type === 'Humidity Sensor') {
      this.gethumiditysensorlist();
    }

  }
  gethumiditysensorlist() {

    this.sensorService.gethumiditylist().subscribe((response: any) => {

      this.humiditySensors = response.data;

      this.deviceNames = this.humiditySensors;

    });

  }
  getsmokesensorlist() {
    this.sensorService.getsmokesensorlist().subscribe((response: any) => {
      this.smokeSensors = response.data;

      this.deviceNames = this.smokeSensors.flatMap((device: any) =>
        device.sensors
      );


    });
  }
  onGetDtslist() {
    this.dtsService.GetData().subscribe((response: any) => {
      this.DTSlist = response.data
    
  this.DTSlist = response.data;

     
    });

  }
  // selectDts(element: any) {
  //   this.deviceId = element.id
  //   this.dtsName = element.dtsName;
  //   this.Channelist = [];
  //   this.zones = [];
  //   this.getChannellist();
  // }
  selectDts(element: any, device?: any) {

     if (!element) {
    this.deviceId = null;
    this.dtsName = null;

    this.Channelist = [];
    this.zones = [];

    this.hooterForm.patchValue({
      channelId: null,
      zoneId: null
    });

    return;
  }
  this.deviceId = element.id;
  this.dtsName = element.dtsName;

  this.Channelist = [];
  this.zones = [];
this.hooterForm.patchValue({
    channelId: null,
    zoneId: null
  });
  let channelBody = {
    deviceId: this.deviceId
  };

  this.dtsService.getChannelData(channelBody).subscribe((response: any) => {

    this.Channelist = response.data;

    if (device?.channelId) {

      const selectedChannel = this.Channelist.find(
        ch => ch.id === device.channelId
      );

      if (selectedChannel) {

        this.hooterForm.patchValue({
          channelId: selectedChannel
        });

        this.selectChannel(selectedChannel, device);

      }

    }

  });

}
  // selectChannel(element: any) {
  //   this.channelId = element.id;
  //   this.channelName = element.channelName;
  //   this.zones = [];   // clear previous zones
  //   this.hooterForm.patchValue({ zoneId: '' });

  //   this.getZoneList();

  // }
//   selectChannel(element: any, device?: any) {
//   this.hooterForm.patchValue({
//     zoneId: null
//   });
//   this.channelId = element.id;
//   this.channelName = element.channelName;

//   let payload = {
//     deviceId: this.deviceId,
//     channelId: this.channelId
//   };

//   this.dtsService.getZoneList(payload).subscribe((response: any) => {

//     this.zones = response.data;

//     if (device?.zoneId) {

//       const selectedZone = this.zones.find(
//         z => z.id === device.zoneId
//       );

//       if (selectedZone) {
//         this.hooterForm.patchValue({
//           zoneId: selectedZone
//         });
//       }

//     }

//   });

// }
selectChannel(element: any, device?: any) {

  if (!element) {
    this.channelId = null;
    this.channelName = '';
    this.zones = [];

    this.hooterForm.patchValue({
      zoneId: null
    });

    return;
  }

  this.channelId = element.id;
  this.channelName = element.channelName;

  // IMPORTANT: clear zone when channel changes
  this.zones = [];
  this.hooterForm.patchValue({
    zoneId: null
  });

  let payload = {
    deviceId: this.deviceId,
    channelId: this.channelId
  };

  this.dtsService.getZoneList(payload).subscribe((response: any) => {

    this.zones = response.data;

    if (device?.zoneId) {
      const selectedZone = this.zones.find(
        z => z.id === device.zoneId
      );

      if (selectedZone) {
        this.hooterForm.patchValue({
          zoneId: selectedZone
        });
      }
    }

  });

}
  getChannellist() {
    let channelBody = {
      deviceId: this.deviceId
    }
    this.dtsService.getChannelData(channelBody).subscribe((response: any) => {
      const allchannels = response.data
      this.Channelist = allchannels;


    })
  }
  getZoneList() {
    let payload = {
      deviceId: this.deviceId,
      channelId: this.channelId
    };

    this.dtsService.getZoneList(payload).subscribe((response: any) => {

      this.zones = response.data;



    });
  }


  addHooter() {

    const form = this.hooterForm.value;
    console.log("Form Values:", form);
    if (this.hooterForm.invalid) {
      this.hooterForm.markAllAsTouched();
      return;
    }

    if (!form.deviceType || !form.deviceName) {
      return;
    }
console.log("Selected Zone Object:", form.zoneId);
    const data = {
      deviceType: form.deviceType,
      id: form.deviceName?.id,
      deviceId: form.deviceType === 'DTS' ? form.deviceName?.id : null,
      channelId: form.deviceType === 'DTS' ? form.channelId?.id : null,
zoneId: form.deviceType === 'DTS' && form.zoneId ? form.zoneId.id : null,
      deviceName: form.deviceType === 'DTS'
        ? form.deviceName?.dtsName
        : form.deviceName?.name,

      channelName: form.channelId ? form.channelId.channelName : '',

zoneName: form.zoneId ? form.zoneId.zoneName : '',
    };

const exists = this.hooterDevices.some((d, i) => {

  if (i === this.editIndex) return false;

  // DTS duplicate check
 if (data.deviceType === 'DTS') {
  return (
    d.deviceType === 'DTS' &&
    Number(d.deviceId) === Number(data.deviceId) &&
    Number(d.channelId || 0) === Number(data.channelId || 0) &&
    Number(d.zoneId || 0) === Number(data.zoneId || 0)
  );
}

  // Sensor duplicate check
  return (
    d.deviceType === data.deviceType &&
    d.id === data.id
  );

});
  if (exists) {
    this.saveErrorMsg = 'Device already added';
    // setTimeout(() => this.saveErrorMsg = '', 2000);
    return;
  }
this.saveErrorMsg = '';
    if (this.editIndex === null) {
      this.hooterDevices.push({ ...data });
    }
    else {
      this.hooterDevices[this.editIndex] = { ...data };
      this.editIndex = null;
    }
    this.hooterForm.patchValue({
  deviceType: '',
  deviceName: '',
      channelId: '',
      zoneId: ''
    });
    this.hooterForm.get('deviceType')?.markAsUntouched();
this.hooterForm.get('deviceName')?.markAsUntouched();
    this.deviceNames = [];
    form.deviceName = null;
    form.deviceType = null;
  }

  editDevice(index: number) {

    const item = this.hooterDevices[index];

    this.editIndex = index;


    this.hooterForm.patchValue({
      deviceType: item.deviceType
    });

    this.onDeviceTypeChange();

    setTimeout(() => {

//      if (item.deviceType === 'DTS') {

//   const selectedDts = this.DTSlist.find(
//     d => d.dtsName === item.deviceName
//   );

//   if (selectedDts) {

//     this.hooterForm.patchValue({
//       deviceName: selectedDts
//     });

//     this.selectDts(selectedDts, {
//       channelId: item.channelId,
//       zoneId: item.zoneId
//     });

//   }

// }
if (item.deviceType === 'DTS') {

  this.dtsService.GetData().subscribe((res: any) => {

    this.DTSlist = res.data;

    const selectedDts = this.DTSlist.find(
      d => d.dtsName === item.deviceName
    );

    if (selectedDts) {

      this.hooterForm.patchValue({
        deviceName: selectedDts
      });

      this.selectDts(selectedDts, {
        channelId: item.channelId,
        zoneId: item.zoneId
      });

    }

  });

}
      else {

        if (item.deviceType === 'Smoke Sensor') {

          this.sensorService.getsmokesensorlist().subscribe((response: any) => {
            this.smokeSensors = response.data;

            this.deviceNames = this.smokeSensors.flatMap((device: any) => device.sensors);

            const selectedDevice = this.deviceNames.find(
              d => d.name === item.deviceName
            );

            if (selectedDevice) {
              this.hooterForm.patchValue({
                deviceName: selectedDevice
              });
            }

          });

        }

        if (item.deviceType === 'Humidity Sensor') {

          this.sensorService.gethumiditylist().subscribe((response: any) => {
            this.humiditySensors = response.data;

            this.deviceNames = this.humiditySensors;

            const selectedDevice = this.deviceNames.find(
              d => d.name === item.deviceName
            );

            if (selectedDevice) {
              this.hooterForm.patchValue({
                deviceName: selectedDevice
              });
            }

          });

        }

      }

    }, 200);

  }

deleteDevice(index: number) {

  this.hooterDevices.splice(index, 1);

  // if deleted device was currently shown in form
  if (this.editIndex === index || this.editIndex === null) {

    if (this.hooterDevices.length > 0) {

      // load next available device
      this.loadDeviceToForm(this.hooterDevices[0]);

    } else {

      // clear form if no devices left
      this.hooterForm.patchValue({
        deviceType: null,
        deviceName: null,
        channelId: null,
        zoneId: null
      });

      this.deviceNames = [];
      this.Channelist = [];
      this.zones = [];
    }

    this.editIndex = null;
  }

}

  saveAllHooters() {
    if (!this.hooterDevices.length) {
      this.saveErrorMsg = 'Please add at least one device before saving';
      return;
    }

    this.saveErrorMsg = '';
    const form = this.hooterForm.value;
    const humiditySensorIds: number[] = [];
    const smokeSensorIds: number[] = [];
    const dtsIds: number[] = [];
    const channelIds: number[] = [];
    const zoneIds: number[] = [];
    this.hooterDevices.forEach(device => {

      if (device.deviceType === 'Humidity Sensor') {
        humiditySensorIds.push(device.id);
      }

      if (device.deviceType === 'Smoke Sensor') {
        smokeSensorIds.push(device.id);
      }
      if (device.deviceType === 'DTS') {

        if (device.zoneId) {
          zoneIds.push(device.zoneId);
        }
        else if (device.channelId) {
          channelIds.push(device.channelId);
        }
        else if (device.deviceId) {
          dtsIds.push(device.deviceId);
        }

      }

    });

    const payload: any = {
      name: form.hooterName,
      ipAddress: form.ipAddress,
      humiditySensorIds: humiditySensorIds,
      smokeSensorIds: smokeSensorIds,
      channelIds: channelIds,
      zoneIds: zoneIds,
      dtsIds: dtsIds

    };
    if (this.isEditMode) {
      payload.id = this.data.data.id;
    }
    if (this.isEditMode) {

      this.sensorService.updateHooter(payload).subscribe((res: any) => {
        if (res.success) {
          this.setResponseStatusMessage(res);
        }
      },
        (error) => {
          this.dialog.open(FailurestatusComponent, {
            width: '30%',
            data: {
              flag: true,
              msg: error.message,
            },
            disableClose: true,
          });
        });

    } else {

      this.sensorService.addHooter(payload).subscribe((res: any) => {
        this.setResponseStatusMessage(res);
      },
        (error) => {
          console.log(error);
          this.dialog.open(FailurestatusComponent, {
            width: '30%',
            data: {
              flag: true,
              msg: error.message,
            },
            disableClose: true,
          });
        })
        ;

    }
  }
  setResponseStatusMessage(response: any) {
    if (response.success) {
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
      this.delay();
      this.saveClicked.emit();

    }
    else {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
    }
  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 1500));
    this.dialog.closeAll();
  }
}
