import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-static-label',
  templateUrl: './static-label.component.html',
  styleUrls: ['./static-label.component.scss']
})
export class StaticLabelComponent implements OnInit{
  @Output() saveClicked = new EventEmitter<any>();

  labelForm!: FormGroup;
  title: string = 'Add Static Label';
  isEdit: boolean=false;
  pageList: any[] = [];
  constructor(private readonly fb: FormBuilder,@Inject(MAT_DIALOG_DATA) public data: any ,private readonly dialog:MatDialog,
  private readonly dtsService:DtsManagementService,
  private readonly labelSyncService: DtsManagementService,) {}

  ngOnInit(): void {
    console.log(this.data)
    this.isEdit = this.data.title == 'edit';
   
    this.createForm();
    this.getPageList();
    if (this.data && this.data.label) {
if (this.data.title=='edit'){
  this.title = 'Edit Static Label';
  this.setDefaultValues(this.data.label); 

}
    }
   
  }
  restrictDecimals(event: any, field: string) {
    const value = event.target.value;
    if (value && value.includes('.')) {
      const [intPart, decimalPart] = value.split('.');
      if (decimalPart.length > 2) {
        event.target.value = intPart + '.' + decimalPart.slice(0, 2);
        this.labelForm.get(field)?.setValue(parseFloat(event.target.value), { emitEvent: false });
      }
    }
  }
  
  
  
  createForm(): void {
    this.labelForm = this.fb.group({
      name: ['', Validators.required],
      left: [100, [Validators.required, Validators.min(0)]],
      top: [100, [Validators.required, Validators.min(0)]],
      width: [100, [Validators.required, Validators.min(1)]],
      height: [30, [Validators.required, Validators.min(1)]],
    
      fontsize: [14, Validators.required],
      colour: ['#2B3674', Validators.required],
      parentId: [null] 
    });
  }
  private setDefaultValues(label: any): void {
     const canvasWidth = this.data.canvasWidth;
  const canvasHeight = this.data.canvasHeight;
  let normalizedLeft = label.left;
  let normalizedTop = label.top;

  if (label.left > 1) {
    normalizedLeft = label.left / canvasWidth;
  }

  if (label.top > 1) {
    normalizedTop = label.top / canvasHeight;
  }
  

    this.labelForm.patchValue({
      name: label.name,

      left: normalizedLeft * canvasWidth,
    top: normalizedTop * canvasHeight,  
      width: label.width,
      height: label.height,
      fontsize: label.fontsize,
      colour: label.colour,
      parentId:label.parentId
    });
    console.log('Canvas Width:', canvasWidth);
console.log('Canvas Height:', canvasHeight);
  }
  flatPages: { id: number, displayName: string }[] = [];

  getPageList() {
    this.dtsService.getPageList().subscribe((res: any) => {
      if (res?.data) {
        this.flatPages = this.buildFlatList(res.data);
      }
    });
  }
  
  buildFlatList(nodes: any[], parentPath: string = ''): any[] {
    let result: any[] = [];
  
    nodes.forEach(node => {
      const currentPath = parentPath ? `${parentPath} / ${node.name}` : node.name;
  
      result.push({
        id: node.id,
        displayName: currentPath
      });
  
      if (node.children && node.children.length > 0) {
        result = result.concat(this.buildFlatList(node.children, currentPath));
      }
    });
  
    return result;
  }
  
  
 
  submitForm(): void {
    if (this.labelForm.valid) {
      const formData = this.labelForm.value;
  
     const canvasWidth = this.data.canvasWidth;
const canvasHeight = this.data.canvasHeight;

const payload = {
  ...formData,
  pageId: this.data.pageId,
  left: formData.left / canvasWidth,
  top: formData.top / canvasHeight,
 
};
      if (payload.parentId === 'null' || payload.parentId === null || payload.parentId === '') {
        payload.parentId = null;
      }
      if (this.isEdit) {
        // Add label ID if required by edit API
        payload['id'] = this.data.label.id;
       
    
  console.log(payload)
        this.dtsService.updateLabeldata(payload).subscribe((response: any) => {
          this.setResponseStatusMessage(response);
        });
      } else {
        this.dtsService.addLabeldata(payload).subscribe((response: any) => {
          this.setResponseStatusMessage(response);
        });
      }
    } else {
      this.labelForm.markAllAsTouched();
    }
  }
  
  onCancel(){
    this.dialog.closeAll();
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
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }
}
