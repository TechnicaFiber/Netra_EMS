import { ChangeDetectorRef, Component, Inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';

@Component({
  selector: 'app-point-details',
  templateUrl: './point-details.component.html',
  styleUrls: ['./point-details.component.scss']
})
export class PointDetailsComponent {
  coordinatesForm: FormGroup;
  dataSource = new MatTableDataSource<FormGroup>();
  constructor(
    public readonly dialogRef: MatDialogRef<PointDetailsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private readonly fb: FormBuilder,
    private readonly cd: ChangeDetectorRef
  ) {
    console.log(data)
    this.coordinatesForm = this.fb.group({
      name: [this.data.name || '', Validators.required],
      fiberThickness: [this.data.fiberThickness || '', Validators.required],
      fiberColour: [this.data.fiberColour || '', Validators.required],
      coordinates: this.fb.array([]),
    });

    // Initialize existing points
    if (this.data.forwardPoints && this.data.reversePoints) {
      this.data.forwardPoints.forEach((forwardPoint: any, index: number) => {
        const reversePoint = this.data.reversePoints[index];
  
        this.coordinates.push(
          this.createPointGroup({
            x: forwardPoint.x,
            y: forwardPoint.y,
            forwardIn: forwardPoint.in ?? 0,
            forwardOut: forwardPoint.out ?? 0,
            reverseIn: reversePoint?.in ?? 0,
            reverseOut: reversePoint?.out ?? 0,
          })
        );
      });
    }
  }
  ngOnInit() {
    this.dataSource.data = this.coordinates.controls as FormGroup[];
  }
  get coordinates(): FormArray {
    return this.coordinatesForm.get('coordinates') as FormArray;
  }

  
  createPointGroup(point: any = { x: 0, y: 0, in: 0, out: 0 }): FormGroup {
    return this.fb.group({
      x: [point.x, Validators.required],
      y: [point.y, Validators.required],
      forwardIn: [point.forwardIn ?? 0, [Validators.required, Validators.pattern('^[0-9]*$')]],
    forwardOut: [point.forwardOut ?? 0, [Validators.required, Validators.pattern('^[0-9]*$')]],
    reverseIn: [point.reverseIn ?? 0, [Validators.required, Validators.pattern('^[0-9]*$')]],
    reverseOut: [point.reverseOut ?? 0, [Validators.required, Validators.pattern('^[0-9]*$')]]
    });
  }

  addPoints(): void {
    console.log("addddddddd")
    const lastGroup = this.coordinates.at(this.coordinates.length - 1);
    const lastX = lastGroup?.get('x')?.value || 0;
    const lastY = lastGroup?.get('y')?.value || 0;

    const newPoint = this.createPointGroup({ x: lastX + 10, y: lastY + 10 });
    this.coordinates.push(newPoint);
    console.log('Points after add:', this.coordinates.value);
    this.dataSource.data = this.coordinates.controls as FormGroup[];

    this.cd.detectChanges();
  }

  deletePoint(index: number): void {
    console.log('Deleting point at index:', index);
    this.coordinates.removeAt(index);
    this.dataSource.data = this.coordinates.controls as FormGroup[];

    this.cd.detectChanges();
    console.log('Points after delete:', this.coordinates.value);
  }

  onSave(): void {
    let resultData;

    if (this.coordinates.length === 0) {
      resultData = { id: this.data.id };
    } else {
      resultData = {
        coordinates: this.coordinatesForm.value.coordinates.map((coord: any) => ({
          ...coord,
          id: this.data.id,
          name: this.coordinatesForm.value.name,
          fiberThickness: this.coordinatesForm.value.fiberThickness,
          fiberColour: this.coordinatesForm.value.fiberColour
        }))
      };
    }

    console.log(resultData);
    this.dialogRef.close(resultData);
  }
}
