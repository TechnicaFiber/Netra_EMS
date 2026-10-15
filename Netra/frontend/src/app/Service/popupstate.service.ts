import { Injectable } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { AlarmDataComponent } from '../Dashboard/dtsList/alarm-data/alarm-data.component';

@Injectable({
  providedIn: 'root'
})
export class PopupstateService {

  constructor() { }
  private openedPopups = new Set<string>();
  private popupRefs: MatDialogRef<AlarmDataComponent>[] = [];
  addPopup(key: string) {
    this.openedPopups.add(key);
  }

  hasPopup(key: string): boolean {
    return this.openedPopups.has(key);
  }

  removePopup(key: string) {
    this.openedPopups.delete(key);
  }

  clearPopups() {
    this.openedPopups.clear();
    console.log("clearrrrrrrrr",this.openedPopups)
  }

  addPopupRef(ref: MatDialogRef<AlarmDataComponent>) {
    this.popupRefs.push(ref);
  }

  removePopupRef(ref: MatDialogRef<AlarmDataComponent>) {
    this.popupRefs = this.popupRefs.filter(p => p !== ref);
  }

  getPopupRefs(): MatDialogRef<AlarmDataComponent>[] {
    return this.popupRefs;
  }

  private zIndexCounter = 4000;

getNextZIndex(): number {
  return ++this.zIndexCounter;
}
getTopmostPopupRef(): MatDialogRef<any> | null {
  return this.popupRefs.length > 0 ? this.popupRefs[this.popupRefs.length - 1] : null;
}
}
