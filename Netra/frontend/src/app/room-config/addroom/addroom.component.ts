import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { RoomconfigService } from 'src/app/Service/roomconfig.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-addroom',
  templateUrl: './addroom.component.html',
  styleUrls: ['./addroom.component.scss']
})
export class AddroomComponent {
  @Output() saveClicked = new EventEmitter<any>();
  firstFormGroup: FormGroup;
  secondFormGroup: FormGroup;
  buidings: any[] = [];
  floors: any[] = [];
  rooms: any[] = [];
  selectedbuildingId: any = '';
  selectedfloorid: any = '';
  selectedroomid: any = '';
  imageselected: any = '';
  selectedEquipment: { type: string, id: string }[] = [];
  floorsLoaded$ = new Subject<void>();
 roomLoaded$ = new Subject<void>();
 isSaveEnabled:boolean= false;

  constructor(
    private readonly formBuilder: FormBuilder,
    private roominfoservice: RoomconfigService,
    private readonly dialog: MatDialog,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.firstFormGroup = this.formBuilder.group({
      buildingName: ['', Validators.required],
      floor: ['', Validators.required],
      roomName: ['', Validators.required]
    });
    this.secondFormGroup = this.formBuilder.group({
      selectedRoom: ['']
    });

    if (this.data?.isEdit) {
      console.log('Edit mode:', this.data.roomData);
      this.initializeFormWithRoomData(this.data.roomData);
    }
  }


  

  
  ngOnInit() {
    this.getbuilding();
  }
  getbuilding() {
    let payload = {};
    this.roominfoservice.getroominfo(payload).subscribe((response: any) => {
      this.buidings = response.data;
    });

    this.firstFormGroup.get('buildingName')?.valueChanges.subscribe((selectedName: string) => {
      const selectedBuilding = this.buidings.find(building => building.name === selectedName);
      if (selectedBuilding) {
        this.selectedbuildingId = selectedBuilding.id;
        this.roominfoservice.setSelectedBuildingId(this.selectedbuildingId);
        this.getfloor();
      } else {
        console.error('Selected building not found:', selectedName);
      }
    });
  }


  onSave() {
      let payload;
      if (this.data?.isEdit) {
        this.roominfoservice.getSelectedEquipment().subscribe(selectedEquipment => {
          this.selectedEquipment = selectedEquipment;
          console.log('Selected Equipment:', this.selectedEquipment);
        });   
        console.log("Edit API call");
        payload = {
          id: this.data.roomData.data.id,
          building: Number(this.selectedbuildingId),
          floor: Number(this.selectedfloorid),
          room: this.selectedroomid,
          sensors: this.selectedEquipment
        };
  
        // Call edit API
        // this.roominfoservice.getroomsaveedit(payload).subscribe((response: any) => {
        //   console.log(response);
        //   this.setResponseStatusMessage(response);
        // });
        this.roominfoservice.getroomsaveedit(payload).subscribe({
  next: (response: any) => {
    this.setResponseStatusMessage(response);
  },
  error: (err:any) => {
    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
msg: err?.error?.message ||
           err?.message ||
           'Something went wrong'    
            },
      disableClose: true
    });
  }
});
      } else {
        console.log("Add API call");
        this.roominfoservice.getSelectedEquipment().subscribe(selectedEquipment => {
          this.selectedEquipment = selectedEquipment;
          console.log('Selected Equipment:', this.selectedEquipment);
        }); 
        payload = {
          building: Number(this.selectedbuildingId),
          floor: Number(this.selectedfloorid),
          room: this.selectedroomid,
          sensors: this.selectedEquipment
        };
  
        // this.roominfoservice.getroomadd(payload).subscribe((response: any) => {
        //   console.log(response);
        //   this.setResponseStatusMessage(response);
        // });
        this.roominfoservice.getroomadd(payload).subscribe({
  next: (response: any) => {
    console.log(response);
    this.setResponseStatusMessage(response);
  },
  error: (err: any) => {
    console.log(err);

    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
 msg: err?.error?.message ||
           err?.message ||
           'Something went wrong'
                },
      disableClose: true
    });
  }
});
      }
  }
  
  validateFirstStep() {
    if (this.firstFormGroup.invalid) {
      this.firstFormGroup.markAllAsTouched(); 
    }
  }
  
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }

  passText() {
    const roomControl = this.firstFormGroup.get('roomName');
    if (roomControl) {
      this.selectedroomid;
    } else {
      console.error('Room control not found');
    }
    this.onSave();
  }

  isDtsStepActive = false;

  onStepChange(event: any) {
    this.isDtsStepActive = event.selectedIndex === 2; 
  }

  
  getfloor() {
    let payload = {
      pageId: this.selectedbuildingId
    };
    this.roominfoservice.getroominfo(payload).subscribe((response: any) => {
      this.floors = response.data;
      console.log('Floors fetched:', this.floors);
      this.floorsLoaded$.next();
    });

    this.firstFormGroup.get('floor')?.valueChanges.subscribe((selectedName: string) => {
      const selectedFloor = this.floors.find(floor => floor.name === selectedName);
      if (selectedFloor) {
        this.selectedfloorid = selectedFloor.id;
        console.log('Selected Floor ID:', this.selectedfloorid);
        this.roominfoservice.setSelectedFloorId(this.selectedfloorid);
        this.getroom();
      } else {
        console.error('Selected floor not found:', selectedName);
      }
    });
  }

  getroom(){
    let payload = {
      pageId: this.selectedfloorid
    };
    this.roominfoservice.getroominfo(payload).subscribe((response: any) => {
      this.rooms = response.data;
      this.roomLoaded$.next()
    });
    this.firstFormGroup.get('roomName')?.valueChanges.subscribe((selectedName: string) => {
      const selectedRooms = this.rooms.find(room => room.name === selectedName);
      if (selectedRooms) {
        this.selectedroomid = selectedRooms.id;
        console.log(selectedName);
        console.log('Selected Room ID:', this.selectedroomid);
        this.roominfoservice.setSelectedRoomId(this.selectedroomid);
            this.imageselected = environment.imageUrl + selectedRooms.imageUrl;
      } else {
        console.error('Selected Room not found:', selectedName);
      }
    });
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
      this.saveClicked.emit();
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

  initializeFormWithRoomData(roomData: any) {
    if (this.data?.isEdit) {
      console.log(roomData.data);
      this.firstFormGroup.get('buildingName')?.setValue(roomData.data.buildingName);
      this.floorsLoaded$.subscribe(() => {
 setTimeout(() => {
    this.firstFormGroup.get('floor')?.setValue(roomData.data.floorName);
  }, 100);      });
      this.selectedbuildingId = roomData.data.building;
      this.getfloor();
      this.roomLoaded$.subscribe(()=>{
 setTimeout(() => {
    this.firstFormGroup.get('roomName')?.setValue(roomData.data.roomName);
  }, 100);      });
      this.getroom();
    }
  }

  onConfirmSensors(){
    this.isSaveEnabled = true;
  }
  
  
  
}
