import { Component, Inject, ViewChild, ElementRef, HostListener } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { PopupstateService } from 'src/app/Service/popupstate.service';

@Component({
  selector: 'app-alarm-data',
  templateUrl: './alarm-data.component.html',
  styleUrls: ['./alarm-data.component.scss']
})
export class AlarmDataComponent {
  @ViewChild('popupContainer', { static: true }) popupContainer!: ElementRef;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private popupStateService: PopupstateService,
    public dialogRef: MatDialogRef<AlarmDataComponent>, private el: ElementRef
  ) {}

  onBringToFront(): void {
    const topmostRef = this.popupStateService.getTopmostPopupRef();
  
    if (!topmostRef || topmostRef === this.dialogRef) return;
  
    // Swap data between this popup and the topmost one
    const currentData = this.data;
    const topData = topmostRef.componentInstance.data;
  
    this.data = topData;
    topmostRef.componentInstance.data = currentData;
  
    // Animate the topmost popup (the one that just received new content)
    topmostRef.componentInstance.animateZoom();
  }
  @HostListener('click')
 
  
  animateZoom(): void {
    const element = this.popupContainer?.nativeElement;
    if (element) {
      element.classList.remove('popup-zoom-effect'); 
      void element.offsetWidth; 
      element.classList.add('popup-zoom-effect');
    }
  }
  
}
