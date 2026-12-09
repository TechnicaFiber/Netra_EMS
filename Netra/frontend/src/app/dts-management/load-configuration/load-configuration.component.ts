import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import * as XLSX from 'xlsx';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';

export type LoadConfigurationMode = 'channel' | 'zone';

export interface LoadConfigurationData {
  mode: LoadConfigurationMode;
  deviceId: number;
  dtsName: string;
}

/**
 * Excel columns, in the same format the FRCM client application uses.
 * `header` is the FRCM column name; `key` is the field sent to the backend
 * (null = column is accepted but not used by Netra).
 */
interface ColumnDef {
  header: string;
  key: string | null;
  required?: boolean;
}

const CHANNEL_COLUMNS: ColumnDef[] = [
  { header: 'ChannelId', key: 'channelNumber', required: true },
  { header: 'Name', key: 'channelName', required: true },
  { header: 'Length', key: 'channelLength', required: true },
  { header: 'CorrectionLength', key: null },
  { header: 'ScanPeriod', key: null },
  { header: 'Enabled', key: 'enabled' },
  { header: 'NumberOfZones', key: 'zoneCount', required: true },
];

const ZONE_COLUMNS: ColumnDef[] = [
  { header: 'ChannelId', key: 'channelNumber', required: true },
  { header: 'ZoneId', key: 'zoneNumber', required: true },
  { header: 'Name', key: 'zoneName', required: true },
  { header: 'Start', key: 'zoneStart', required: true },
  { header: 'End', key: 'zoneStop', required: true },
  { header: 'MaxTemp', key: 'maxTempValue' },
  { header: 'MinTemp', key: 'minTempValue' },
  { header: 'PreAlarm', key: 'prealarmValue' },
  { header: 'RateOfRise', key: 'tempRateValue' },
  { header: 'Enabled', key: 'enabled' },
  { header: 'Deviation', key: 'deviationAlarmValue' },
  { header: 'MaxEnable', key: 'maxTempEnable' },
  { header: 'MinEnable', key: 'minTempEnable' },
  { header: 'RoREnable', key: 'tempRateEnable' },
  { header: 'DeviationEnable', key: 'deviationAlarmEnable' },
  { header: 'PreAlarmEnable', key: 'prealarmEnable' },
  { header: 'AssignedRelay', key: 'relay' },
];

/** Template rows, same as the FRCM sample files */
const CHANNEL_SAMPLE = [
  [1, 'Channel 1', 6000, 0, 6, true, 2],
  [2, 'Channel 2', 6000, 0, 6, true, 2],
];
const ZONE_SAMPLE = [
  [1, 1, 'Zone 1', 0, 5000, 45, 25, 30, 1, true, 1, true, true, true, true, true, 'None'],
  [1, 2, 'Zone 2', 5000, 6000, 45, 25, 30, 1, true, 1, true, true, true, true, true, 'None'],
];

/** "Number Of Zones" / "numberofzones" / "NumberOfZones" all match */
const normalizeHeader = (value: any): string =>
  String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const isFalse = (value: any): boolean => {
  if (value === false) return true;
  const text = String(value ?? '').trim().toLowerCase();
  return ['false', 'no', 'n', '0', 'disabled', 'off'].includes(text);
};

const isZero = (value: any): boolean =>
  value === '' || value === null || value === undefined || Number(value) === 0;

@Component({
  selector: 'app-load-configuration',
  templateUrl: './load-configuration.component.html',
  styleUrls: ['./load-configuration.component.scss'],
})
export class LoadConfigurationComponent {
  @Output() saveClicked = new EventEmitter<any>();

  title: string;
  fileName = '';
  rows: any[] = [];
  skippedDisabled = 0;
  skippedUnconfigured = 0;
  errors: string[] = [];
  missingColumns: string[] = [];
  isApplying = false;

  readonly columns: ColumnDef[];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: LoadConfigurationData,
    private readonly dialogRef: MatDialogRef<LoadConfigurationComponent>,
    private readonly dialog: MatDialog,
    private readonly dtsService: DtsManagementService
  ) {
    this.columns = data.mode === 'channel' ? CHANNEL_COLUMNS : ZONE_COLUMNS;
    this.title = data.mode === 'channel' ? 'Load Channel Configuration' : 'Load Zone Configuration';
  }

  get itemLabel(): string {
    return this.data.mode === 'channel' ? 'channel' : 'zone';
  }

  get columnList(): string {
    return this.columns.map((c) => c.header).join(', ');
  }

  get channelsInSheet(): number {
    return new Set(this.rows.map((r) => String(r.channelNumber))).size;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    this.resetState();
    if (!file) {
      return;
    }

    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['xls', 'xlsx', 'csv'].includes(extension || '')) {
      this.errors = ['Only Excel files (.xlsx, .xls) or .csv are allowed.'];
      input.value = '';
      return;
    }

    this.fileName = file.name;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      try {
        const workbook = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const matrix: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: true });
        this.parseSheet(matrix);
      } catch (err) {
        console.error(err);
        this.errors = ['Could not read the Excel file. Please check the file and try again.'];
      }
    };
    reader.readAsArrayBuffer(file);
    input.value = '';
  }

  private resetState(): void {
    this.fileName = '';
    this.rows = [];
    this.skippedDisabled = 0;
    this.skippedUnconfigured = 0;
    this.errors = [];
    this.missingColumns = [];
  }

  private parseSheet(matrix: any[][]): void {
    // The header row is the first non-empty row
    const headerIndex = matrix.findIndex((r) => r.some((c) => String(c).trim() !== ''));
    if (headerIndex < 0) {
      this.errors = ['The Excel sheet is empty.'];
      return;
    }

    const headers = matrix[headerIndex].map(normalizeHeader);
    const columnIndex: { [key: string]: number } = {};
    this.columns.forEach((col) => {
      const idx = headers.indexOf(normalizeHeader(col.header));
      if (idx >= 0 && col.key) {
        columnIndex[col.key] = idx;
      }
    });

    this.missingColumns = this.columns
      .filter((c) => c.required && c.key && columnIndex[c.key] === undefined)
      .map((c) => c.header);
    if (this.missingColumns.length > 0) {
      return;
    }

    const parsed: any[] = [];
    for (let i = headerIndex + 1; i < matrix.length; i++) {
      const line = matrix[i];
      if (!line || line.every((c) => String(c).trim() === '')) {
        continue;
      }
      const row: any = { rowNumber: i + 1 };
      Object.keys(columnIndex).forEach((key) => {
        const value = line[columnIndex[key]];
        row[key] = typeof value === 'string' ? value.trim() : value;
      });

      // Same rules as FRCM: disabled rows are not applied
      if (columnIndex['enabled'] !== undefined && isFalse(row.enabled)) {
        this.skippedDisabled++;
        continue;
      }
      // FRCM treats a zone with Start = 0 and End = 0 as not configured
      if (this.data.mode === 'zone' && isZero(row.zoneStart) && isZero(row.zoneStop)) {
        this.skippedUnconfigured++;
        continue;
      }
      delete row.enabled;
      parsed.push(row);
    }

    if (parsed.length === 0) {
      this.errors = [`No enabled ${this.itemLabel} rows found below the header row.`];
      return;
    }
    this.rows = parsed;
  }

  downloadTemplate(): void {
    const header = this.columns.map((c) => c.header);
    const sample = this.data.mode === 'channel' ? CHANNEL_SAMPLE : ZONE_SAMPLE;
    const sheetName = this.data.mode === 'channel' ? 'Channels' : 'Zones';
    const sheet = XLSX.utils.aoa_to_sheet([header, ...sample]);
    sheet['!cols'] = header.map((h) => ({ wch: Math.max(10, h.length + 2) }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
    XLSX.writeFile(workbook, `FRCM_${sheetName}.xlsx`);
  }

  apply(): void {
    if (this.rows.length === 0 || this.isApplying) {
      return;
    }
    this.isApplying = true;
    this.errors = [];

    const request =
      this.data.mode === 'channel'
        ? this.dtsService.loadChannelConfiguration({ deviceId: this.data.deviceId, channels: this.rows })
        : this.dtsService.loadZoneConfiguration({ deviceId: this.data.deviceId, zones: this.rows });

    request.subscribe({
      next: (response: any) => {
        this.isApplying = false;
        if (response?.success) {
          this.saveClicked.emit(response);
          this.dialogRef.close(true);
          const successRef = this.dialog.open(SuccessmessageComponent, {
            width: '25%',
            data: { flag: true, msg: response.message },
            disableClose: true,
          });
          setTimeout(() => successRef.close(), 2000);
        } else {
          this.errors = response?.errors?.length ? response.errors : [response?.message || 'Failed to load configuration'];
        }
      },
      error: (err: any) => {
        this.isApplying = false;
        const body = err?.error;
        if (body?.errors?.length) {
          this.errors = body.errors;
        } else {
          this.errors = [body?.message || 'Failed to load configuration'];
        }
      },
    });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
