import { Component, EventEmitter, Inject, Output, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { MatStepper } from '@angular/material/stepper';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';

interface Channel {
  id?: number;
  name: string;
  connectionType: 'Onvif' | 'Api';
  ptzModel: boolean;
  zoom: boolean;
  preset: number;
  rtspUrl: string;
  channel:number
}
@Component({
  selector: 'app-add-camera',
  templateUrl: './add-camera.component.html',
  styleUrls: ['./add-camera.component.scss'],
})
export class AddCameraComponent {

@Output() saveClicked = new EventEmitter<any>();
@ViewChild('stepper') stepper!: MatStepper;

sensornameInput :string=''
channelNo:number | undefined
ipAddress: string = ''; 
port: any = ''; 
username:string='';
password:string='';
connectionType:string='onvif'
streamType:string=''
type:string=''
isIpValid: boolean = true;
model:boolean|null=null;
zoomoption:boolean|null=null;
nvrId: any;
  channels: Channel[] = [];
  isEditing: boolean = false;
  warningMessage: string | null = null;
isSaveDisabled = false;
constructor( public dialog:MatDialog, private sensorservice:SensorService,
  @Inject(MAT_DIALOG_DATA) public data:any
){
  this.updateChannels();
console.log(data);
if (data.editData) {
  this.isEditing = true;
  this.populateEditData(data.editData);
} else {
  this.updateChannels();
}
}
populateEditData(editData: any) {
  this.sensornameInput = editData.name;
  this.ipAddress = editData.ip;
  this.port = editData.port;
  this.username = editData.username;
  this.password = editData.password;
  this.type = editData.type;
  this.streamType = editData.streamType;
  this.nvrId = editData.id;
  this.channelNo = editData.channelCount;

  // Populate channels from editData
  this.channels = editData.Cameras.map((cam: any) => ({
    id: cam.id,
    name: cam.name,
    connectionType: cam.connectionType,
    ptzModel: cam.ptz,
    zoom: cam.zoom,
    preset: cam.preset,
    rtspUrl: cam.rtsplink,
    channel:cam.channel,

  }));
}

validateIpAddress():boolean{
  const ipRegex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  this.isIpValid = ipRegex.test(this.ipAddress.trim()); 
  return this.isIpValid;
}

validatePort(){
  return this.port !== null && this.port >= 1 && this.port <= 65535;
}
isValid(): boolean {
  return !!(this.sensornameInput && this.ipAddress && this.validateIpAddress() &&
            this.port && this.validatePort() && this.username && this.password );
}



onConnectionTypeChange(newValue: string) {
  this.type = newValue;

  if (this.type === 'Camera') {
    this.channelNo = 1;  // Set to 1 when Camera is selected

    if (this.isEditing && this.channels.length > 1) {
      const warningDialogRef = this.dialog.open(ConfirmationdialogComponent, {
        data: {
          msg: 'Camera mode supports only one channel. Please delete extra channels manually to proceed.',
          heading: 'Channel Limit Warning'
        },
        width: '40%',
        disableClose: true
      });

      warningDialogRef.componentInstance.confirmClicked.subscribe(() => {
        warningDialogRef.close();
      });
    } else {
      this.updateChannelsWithSensorName();
    }
  } else {
    this.channelNo = undefined;
  }

  this.updateChannels();
}



savebtn() {
  let payload = {
    id: this.isEditing ? this.nvrId : undefined,
    channelCount: this.channelNo,
    name: this.sensornameInput,
    ip: this.ipAddress,
    port: this.port,
    username: this.username,
    password: this.password,
    type: this.type,
    streamType: this.streamType,
  };

  return this.isEditing
    ? this.sensorservice.geteditcameralist(payload)
    : this.sensorservice.addcamerasesnorlist(payload);
}

setResponseStatusMessage(response:any){
  if(response.success){
    this.dialog.open(SuccessstatusComponent,{
      width:'25%',
      data: {
        flag: true,
        msg: response.message
      },
      disableClose: true
    });
    this.saveClicked.emit()
    this.delay();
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

  onNextClick(){
    setTimeout(() => {
      this.updateChannels();  
      this.stepper.next();
    });
  }
  updateChannelsWithSensorName() {
    if (this.sensornameInput) {
      this.channels = [
        {
          id: 1,
          name: this.sensornameInput, 
          connectionType: 'Onvif',
          ptzModel: false,
          zoom: false,
          preset: 0,
          rtspUrl: '',
          channel:0

        }
      ];
    }
  }
updateChannels() {
  if (this.type === 'Camera') {
    this.channelNo = 1; 
  }
  const count = this.channelNo ?? 0;
 
  while (this.channels.length < count) {
    this.channels.push({
      id: this.channels.length + 1,
      name: `Channel ${this.channels.length + 1}`,
      channel:0,
      connectionType: 'Onvif',
      ptzModel: false,
      zoom: false,
      preset: 0,
      rtspUrl: '',
    });
  }

}



onSensorNameChange() {
  if (this.type === 'Camera' && this.channels.length > 0) {
    this.channels[0].name = this.sensornameInput;
  }
}


  onConnectionChange(channel: any) {
    if (channel.connectionType === 'Onvif') {
      channel.ptzModel = false; 
      channel.zoom = false; 
    } else if (channel.connectionType === 'Api') {
      channel.ptzModel = null;
      channel.zoom = false; 
    }
  }

  onModelChange(channel: any) {
    if (channel.ptzModel) {
      channel.zoom = false; 
    }
  }
  isExistingChannel(id: any): boolean {
    return this.data?.editData?.Cameras?.some((cam: any) => cam.id === id);
  }

saveChannels() {
  if (this.channelNo !== undefined && this.channels.length > this.channelNo) {
    this.warningMessage = `⚠️ You have selected ${this.channelNo} channel(s), but ${this.channels.length} exist. Please delete ${this.channels.length - this.channelNo} extra channel(s) before saving.`;
    this.isSaveDisabled = true; 
    return;
  } else {
    this.warningMessage = null; // Reset warning if no extra channels
    this.isSaveDisabled = false;
  }
  this.savebtn().subscribe((response: any) => {
    if (response.success) {
      this.nvrId = response.nvrId; 
console.log(this.nvrId)
      const payload = this.channels.map(channel => ({
        name: channel.name,
        connectionType: channel.connectionType,
        ptz: channel.ptzModel,
        zoom: channel.zoom,
        channel: channel.channel,
        rtsplink: channel.rtspUrl,
        preset: channel.preset,
        ip:this.isEditing?this.data.editData.ip: this.ipAddress,
        nvrId: this.isEditing?this.data.editData.id :this.nvrId,
        ...(this.isEditing && this.isExistingChannel(channel.id) ? { id: channel.id } : {})
      }));

      const saveRequest = this.isEditing
        ? this.sensorservice.editCameraSensor(payload)
        : this.sensorservice.getaddcamerasesnorlist(payload);

      saveRequest.subscribe((channelResponse: any) => {
        if (channelResponse.success) {
          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: { flag: true, msg: channelResponse.message },
            disableClose: true,
          });
          this.saveClicked.emit();
          this.delay();
        } else {
          this.dialog.open(FailurestatusComponent, {
            width: '25%',
            data: { flag: true, msg: channelResponse.message },
            disableClose: true,
          });
        }
      });
    } else {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: { flag: true, msg: response.message },
        disableClose: true,
      });
    }
  },
  (error) => {
    this.dialog.open(FailurestatusComponent, {
      width: '30%',
      data: {
        flag: true,
        msg: error.message 
      },
      disableClose: true
    });
  });
}




deleteChannel(channel: any) {
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete this camera?',
      heading: 'Delete Camera'
    },
    width: '30%',
    disableClose: true
  });

  deletedialogref.componentInstance.confirmClicked.subscribe((response: boolean) => {
    if (response) {
      this.onDelete(channel);
      deletedialogref.close();

    }
  });
}

onDelete(channel: any) {
  this.sensorservice.deleteChannelCamera({ id: channel.id }).subscribe((response: any) => {
    if (response.success) {
      this.channels = this.channels.filter(c => c.id !== channel.id);
      this.channelNo = this.channels.length;
    const  successDialogRef= this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
      this.warningMessage = null; // Reset warning if no extra channels
      this.saveClicked.emit(); // Notify parent about changes
      setTimeout(() => successDialogRef.close(), 2000);

    } else {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
    }
  },
  (error) => {
    this.dialog.open(FailurestatusComponent, {
      width: '30%',
      data: {
        flag: true,
        msg: error.message 
      },
      disableClose: true
    });
  });
}


}
