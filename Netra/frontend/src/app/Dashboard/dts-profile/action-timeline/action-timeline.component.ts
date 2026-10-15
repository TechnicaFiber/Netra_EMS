import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-action-timeline',
  templateUrl: './action-timeline.component.html',
  styleUrls: ['./action-timeline.component.scss']
})
export class ActionTimelineComponent {

constructor(@Inject(MAT_DIALOG_DATA)public data:any){
  console.log(data);
 
}


 
 
getStatusColor(status: string): any {
  let backgroundColor: string;
  const trimmedStatus = status.trim().toLowerCase();  

  switch (trimmedStatus) {
    case 'reset from dts':
      backgroundColor = 'rgb(86, 193, 65)';
      break;
    case 'reset from ems':
      backgroundColor = 'rgb(86, 193, 65)';
      break;
    case 'reset':
      backgroundColor = 'rgb(86, 193, 65)';
      break;
    case 'escalate':
      backgroundColor = 'orange';
      break;
    case 'acknowledge':
      backgroundColor = 'lightblue';
      break;
       case 'unacknowledge':
      backgroundColor = '#bdb9b9';
      break; 
      case 'cleared':
      backgroundColor = '#d1a4a1';
      break;
    case 'pending':
      backgroundColor = 'yellow';
      break;
    default:
      backgroundColor = 'transparent';
      break;
  }

  return { 'background-color': backgroundColor };
}
  

formatDate(dateString: string): string {
  const dateObject = new Date(dateString);
  return dateObject.toLocaleString(); 
}
}


