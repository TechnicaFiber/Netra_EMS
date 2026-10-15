import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { DtsManagementService } from 'src/app/Service/dts-management.service';

export interface filterData {
  content: string;
  checked: boolean;
}
@Component({
  selector: 'app-drop-down-contents',
  templateUrl: './drop-down-contents.component.html',
  styleUrls: ['./drop-down-contents.component.scss']
})
export class DropDownContentsComponent implements OnInit {
  @Input() dropdownData:filterData[] = [];
  showDropDown: boolean | undefined;
  selectedItems:string | undefined
  constructor(private readonly dtsService:DtsManagementService){}
  ngOnInit(): void {
    this.selectedItems = "All";
    this.clearClicked()
  }

  
  selectionChange(item: filterData) {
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
  }
  
  updateSelectedItems() {
    const allOption = this.dropdownData.find(item => item.content === 'All');
    if (!allOption) return;
  
    // Get selected items excluding "All"
    const selectedItems = this.dropdownData.filter(item => item.checked && item.content !== 'All');
  
    // Update the selected items display
    if (allOption.checked) {
      this.selectedItems = 'All';
    } else if (selectedItems.length > 0) {
      this.selectedItems = selectedItems.map(item => item.content).join(', ');
    } else {
      this.selectedItems = 'None Selected';
    }
  }
  

  clearClicked(){
    this.dtsService.filterClearClicked.subscribe(() => {
      const allOption = this.dropdownData.find(item => item.content === 'All');
      if (allOption) {
        this.selectionChange(allOption); // Pass "All" as the item to avoid errors
      }
    });
    
  }
}
