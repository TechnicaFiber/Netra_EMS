import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { VendorConfigurationService } from 'src/app/Service/vendor-configuration.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

interface Sensor {
  id: number;
  name: string;
  deviceId: number;
  selectedSensorType:any;
  sensorType?:any
  status: string;
  roomId: number;
  loopCardId: number;
  loopId:number
}

interface SmokePanel {
  id: number;
  name: string;
  ipAddress: string;
  port: number;
  startingAddress: number;
  slaveId: number;
  totalloopcard: number;
  MainsStatus: string;
  BatteryStatus: string;
  ChargerStatus: string;
  NAC1Status: string;
  NAC2Status: string;
  sensors: Sensor[];
}
function ipValidator(control: any) {
  const ipRegex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  return ipRegex.test(control.value) ? null : { invalidIP: true };
}

@Component({
  selector: 'app-smokedialog',
  templateUrl: './smokedialog.component.html',
  styleUrls: ['./smokedialog.component.scss']
})
export class SmokedialogComponent implements OnInit {
  @Output() saveClicked = new EventEmitter<any>();
  panelForm: FormGroup;
  sensorForm: FormGroup;
  sensors: Sensor[] = [];
  loopCard: { id: number; loopCardId: number }[] = [];
  panelId: any;
  isEdit: boolean = false;
  title: any;
  savepanel: any;
  editsensor:any;
  loopId: any;
  selectedSensorIndex: number | null = null;
  isPanelAdded= false
  sensorTypes:string[]=[]
  selectedSensorType:string='';
  myForm: FormGroup;
  
 
  vendors: any[] = [];
  filteredModels: string[] = [];
  
  selectedVendor: string = '';
  selectedModel: string = '';
  vendorNames: string[] = [];
  constructor(
    private readonly fb: FormBuilder,
    private sensorService: SensorService,
    private readonly dialog: MatDialog,
    private vendorService:VendorConfigurationService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.panelForm = this.fb.group({
      panelName: ['', Validators.required],
      ipAddress: ['', [Validators.required, ipValidator]],
      port: ['', [Validators.required, Validators.min(1), Validators.max(65535)]],
      slaveId: ['', Validators.required],
      loopCards: ['', Validators.required],
      vendorName: ['', Validators.required],
      modelNum: ['', Validators.required]
    });
    

    this.sensorForm = this.fb.group({
      name: ['', Validators.required],
      loopCardId: ['', Validators.required],
      deviceId: ['', Validators.required],
      sensorType:['', Validators.required]
    });
    this.myForm = this.fb.group({
      vendorName: [''],
      modelNum: ['']
    });
  }


  ngOnInit(): void {
    this.isEdit = this.data.type === 'edit';
    console.log(this.data);

    if (this.isEdit) {
      console.log(this.data);
      this.setDefaultValues()
      this.toggleLoopCardsField()
      this.sensors = this.data.editData?.sensor;
    }
    else{
      this.panelForm.controls['loopCards'].enable();
    }
    this.setDefaultValues();
   this.getVendors();
    this.loadLoopCards();
    this.gettypeofsensors();
    console.log(this.data.editData.sensor)
    console.log(this.sensors);
    
  }
  restrictIpInput(event: KeyboardEvent) {
    const allowedChars = /[0-9.]/;
    const inputChar = String.fromCharCode(event.keyCode);
    if (!allowedChars.test(inputChar)) {
      event.preventDefault();
    }
  }
  getVendors() {
    this.vendorService.listVendor().subscribe((response: any) => {
      if (response?.data) {
        this.vendors = response.data;
        this.vendorNames = [...new Set(this.vendors.map(v => v.vendorName))];
  
        if (this.isEdit && this.data.editData.vendorId) {
          const matchedVendor = this.vendors.find(v => v.id === this.data.editData.vendorId);
          if (matchedVendor) {
            this.panelForm.patchValue({
              vendorName: matchedVendor.vendorName,
              modelNum: matchedVendor.model
            });
        
            this.filteredModels = this.vendors
              .filter(v => v.vendorName === matchedVendor.vendorName)
              .map(v => v.model);
          }
        }
        
      }
    });
  }
  
  onVendorChange() {
    const selectedVendor = this.panelForm.get('vendorName')?.value;
  
    this.filteredModels = this.vendors
      .filter(v => v.vendorName === selectedVendor)
      .map(v => v.model);
  
    this.panelForm.get('modelNum')?.setValue('');
  }

  onModelChange(event: any) {
    this.selectedModel = event.target.value;
  }
  toggleLoopCardsField() {
    if (this.isEdit) {
      this.panelForm.controls['loopCards'].disable();
    } else {
      this.panelForm.controls['loopCards'].enable();
    }
  }


  addSensor() {
    const selectedLoopCardId = Number(this.sensorForm.value.loopCardId);
    const loopCard = this.loopCard.find(card => card.loopCardId === selectedLoopCardId);
  
    if (!loopCard) return;
  
    const newSensor = {
      ...this.sensorForm.value,
      loopCardId: loopCard.id,
      loopId: loopCard.loopCardId,
      selectedSensorType: this.sensorForm.value.sensorType
    };
  
    const isDuplicate = this.sensors.some((sensor, index) =>
      sensor.loopCardId === newSensor.loopCardId && (
        (sensor.deviceId === newSensor.deviceId) || 
        (
          sensor.name.trim().toLowerCase() === newSensor.name.trim().toLowerCase() &&
          sensor.sensorType === newSensor.sensorType
        )
      ) && index !== this.selectedSensorIndex 
    );
  
    if (isDuplicate) {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: 'Duplicate sensor found for the selected loop card. Make sure Device ID, Name, and Type are unique.'
        },
        disableClose: true
      });
      return;
    }
  
    if (this.selectedSensorIndex !== null) {
      this.sensors[this.selectedSensorIndex] = newSensor;
      this.selectedSensorIndex = null;
    } else {
      this.sensors.push(newSensor);
    }
  
    this.sensorForm.reset();
    this.selectedSensorType = '';
  }
  
  
  onAddPanel() {
    const selectedVendorName = this.panelForm.get('vendorName')?.value;
    const selectedModel = this.panelForm.get('modelNum')?.value;
  console.log(selectedVendorName,selectedModel)
    const selectedVendor = this.vendors.find(
      v => v.vendorName === selectedVendorName && v.model === selectedModel
    );
    const payload = {
      name: this.panelForm.get('panelName')?.value,
      ipAddress: this.panelForm.get('ipAddress')?.value,
      port: parseInt(this.panelForm.get('port')?.value, 10),
      slaveId: parseInt(this.panelForm.get('slaveId')?.value, 10),
      totalloopcard: parseInt(this.panelForm.get('loopCards')?.value, 10),
      vendorId: selectedVendor.id

    };

    this.sensorService.addSmokePanel(payload).subscribe((response: any) => {
      this.panelId = response.PanelId;
      if (response.success) {
        this.loadLoopCards();
        this.gettypeofsensors();
        this.dialog.open(SuccessstatusComponent, {
          width: '25%',
          data: { flag: true, msg: response.message },
          disableClose: true
        });
        this.saveClicked.emit();
        this.isPanelAdded = true

      }
       else {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: { flag: true, msg: response.message },
          disableClose: true
        });

        this.isPanelAdded = false

      }
    },
    (error) => {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg:  error.message
        },
        disableClose: true
      });
    })
     

  }

  getsmokesensorlist(){
    this.sensorService.getsmokesensorlist().subscribe((response:any)=>{
      console.log(response.data);
     })
  }
  
  gettypeofsensors(){
    this.sensorService.getPannlsensortype().subscribe((response:any)=>{
      this.sensorTypes = response.data ||[]
      console.log(this.sensorTypes);
  })
    }
    onSensorTypeChange(event: Event) {
      const selectElement = event.target as HTMLSelectElement;
      this.selectedSensorType = selectElement.value;
      console.log("Selected Sensor Type:", this.selectedSensorType);
    }

  onEditPanel() {
    const selectedVendorName = this.panelForm.get('vendorName')?.value;
    const selectedModel = this.panelForm.get('modelNum')?.value;
  console.log(selectedVendorName,selectedModel)
    const selectedVendor = this.vendors.find(
      v => v.vendorName === selectedVendorName && v.model === selectedModel
    );
    const payload = {
      id: this.data.editData.id,
      name: this.panelForm.get('panelName')?.value,
      ipAddress: this.panelForm.get('ipAddress')?.value,
      port: parseInt(this.panelForm.get('port')?.value, 10),
      slaveId: parseInt(this.panelForm.get('slaveId')?.value, 10),
      totalloopcard: parseInt(this.panelForm.get('loopCards')?.value, 10),
      vendorId: selectedVendor.id
        };
console.log("Editted",payload);

    this.sensorService.geteditsmokepanellist(payload).subscribe((response: any) => {
      if (response.success) {
        this.panelForm.patchValue({

          panelName: payload.name,
          ipAddress: payload.ipAddress,
          port: payload.port,
          slaveId: payload.slaveId,
          loopCards: payload.totalloopcard
        });
        this.data.editData.name = payload.name;
      this.data.editData.ipAddress = payload.ipAddress;
      this.data.editData.port = payload.port;
      this.data.editData.slaveId = payload.slaveId;
      this.data.editData.totalloopcard = payload.totalloopcard;
       
        this.loadLoopCards();
     
          if (response.success) {
            this.dialog.open(SuccessstatusComponent, {
              width: '25%',
              data: { flag: true, msg: response.message },
              disableClose: true
            });
            this.saveClicked.emit();
          } else {
            this.dialog.open(FailurestatusComponent, {
              width: '25%',
              data: { flag: true, msg: response.message },
              disableClose: true
            });
          }
       
      }
    },
    (error) => {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg:  error.message
        },
        disableClose: true
      });
    });
  }



  loadLoopCards() {
    if (this.isEdit) {
      this.panelId = this.data.editData.id;
      this.setDefaultValues();
    }

    if (this.panelId) {
      this.sensorService.getLoopcard({ id: this.panelId }).subscribe((response: any) => {
        this.loopCard = response.data;
      });
    }
  }

  changeLoopCard(e: any) {
    const selectedLoopCardId = e.target.value;
    this.sensorForm.get('loopCardId')?.setValue(selectedLoopCardId, { onlySelf: true });
  }

  private setDefaultValues() {
    if (this.isEdit) {
      this.title = "Edit Sensor";
      this.savepanel = "Edit Panel";
      this.editsensor="Edit Sensor";
      this.panelForm.get('panelName')?.setValue(this.data.editData.name);
      this.panelForm.get('ipAddress')?.setValue(this.data.editData.ipAddress);
      this.panelForm.get('port')?.setValue(this.data.editData.port);
      this.panelForm.get('slaveId')?.setValue(this.data.editData.slaveId);
      this.panelForm.get('loopCards')?.setValue(this.data.editData.totalloopcard);
      this.panelForm.get('loopCards')?.disable();
      this.sensors = this.data.editData.sensor;
    } else {
      this.title = "Add Sensor";
      this.savepanel = "Add Panel";
      this.panelForm.get('loopCards')?.enable();
    }
  }

  showeditAlert(){
    if(this.isEdit){
      alert("This field cannot be edited.")
    }
  }
 

  editSensor(index: number) {
    this.selectedSensorIndex = index;
    const sensorToEdit = this.sensors[index];
    this.sensorForm.patchValue({
      name: sensorToEdit.name,
      loopCardId: sensorToEdit.loopId,
      deviceId: sensorToEdit.deviceId,
      sensorType:sensorToEdit.sensorType
    });
  }
  deleteSensor(index: number) {
    this.sensors.splice(index, 1);
  }

  setResponseStatusMessage(response: any) {
    if (response.success) {
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: { flag: true, msg: response.message },
        disableClose: true
      });
      this.saveClicked.emit();
      this.delay();
    } else {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: { flag: true, msg: response.message },
        disableClose: true
      });
    }
  }

  async delay() {
    await new Promise(resolve => setTimeout(resolve, 1500));
    this.dialog.closeAll();
  }

  saveallsensors() {
    console.log(this.sensors);
    const sensorsPayload = this.sensors.map(sensor => {
      const loopCard = this.loopCard.find(card => card.loopCardId === sensor.loopCardId);
      console.log(loopCard)
      return {
        ...sensor,
        
      };
    });

    console.log(sensorsPayload);
    this.sensorService.addSensor( sensorsPayload ).subscribe((response: any) => {
      if (response) {
        this.setResponseStatusMessage(response);
      }
    });
  }

  updateAllSensors() {
    console.log(this.sensors);
    
    const sensorsPayload = this.sensors.map(sensor => {
      const loopCard = this.loopCard.find(card => card.loopCardId === sensor.loopCardId);
      console.log(sensor)
      const payload: any = {
        name: sensor.name,
        deviceId: sensor.deviceId,
        loopCardId: sensor.loopCardId,
        sensorType:sensor.sensorType,
        ...(sensor.id && { id: sensor.id }) 
      };
      console.log(payload);
      
      return payload;
    });
  
    const editPayload = {
      panelId: this.data.editData.id,
      sensors: sensorsPayload
    };
  
    console.log(editPayload);
    this.sensorService.getupdateeditsensor(editPayload).subscribe((response: any) => {
      if (response) {
        this.setResponseStatusMessage(response);
      }
    });
  }
  
  
}
