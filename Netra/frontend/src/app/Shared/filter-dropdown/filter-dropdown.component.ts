import { Component, EventEmitter, Input, Output, SimpleChanges } from '@angular/core';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
export interface filterData {
  content: string;
  checked: boolean;
  id?: any;
}
@Component({
  selector: 'app-filter-dropdown',
  templateUrl: './filter-dropdown.component.html',
  styleUrls: ['./filter-dropdown.component.scss']
})
export class FilterDropdownComponent {
 @Input() dropdownData:filterData[] = [];
 @Output() selectionChanged = new EventEmitter<filterData[]>();
  showDropDown: boolean | undefined;
  selectedItems:string | undefined;
  @Input() disabled: boolean = false;
  constructor(private readonly dtsService:DtsManagementService){}
  ngOnInit(): void {
    // this.selectedItems = "All";
    this.clearClicked()
  }
ngAfterViewInit(): void {
  this.clearClicked();
}
  
  selectionChange(item: filterData) {
     if (this.disabled) return;
    const allOption = this.dropdownData.find(option => option.content === 'All');
    if (!allOption) return;
  
    if (item.content === 'All') {
      // If "All" is clicked, check/uncheck all items accordingly
      this.dropdownData.forEach(option => (option.checked = item.checked));
    } else {
      // If any other item is clicked, ensure "All" behaves correctly
      const selectedItems = this.dropdownData.filter(option => option.checked && option.content !== 'All');
  
      // If all individual items are selected, check "All"; otherwise, uncheck it
      allOption.checked = selectedItems.length === this.dropdownData.length - 1;
    }
  
    this.updateSelectedItems();
    const selected = this.dropdownData.filter(item => item.checked);
this.selectionChanged.emit(selected); // 🔥 send to parent
  }
  
updateSelectedItems() {
  const allOption = this.dropdownData.find(item => item.content === 'All');
  if (!allOption) return;

  const selectedItems = this.dropdownData.filter(item => item.checked && item.content !== 'All');

  if (allOption.checked) {
    this.selectedItems = 'All';
  } else if (selectedItems.length > 0) {
    this.selectedItems = selectedItems.map(item => item.content).join(', ');
  } else {
    this.selectedItems = '';   // 🔥 FIX (instead of 'None')
  }
}
  

 clearClicked(){
  this.dtsService.filterClearClicked.subscribe(() => {

   
    this.dropdownData.forEach(item => item.checked = false);

    this.updateSelectedItems();

    this.selectionChanged.emit([]); // send empty selection
  });
}
}
