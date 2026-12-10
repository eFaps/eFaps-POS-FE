import {
  LazyElementDynamicDirective,
  LazyElementsLoaderService,
} from "@angular-extensions/elements";
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import {
  MatChipGrid,
  MatChipInput,
  MatChipInputEvent,
  MatChipRemove,
  MatChipRow,
} from "@angular/material/chips";
import { MatDialog } from "@angular/material/dialog";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInput } from "@angular/material/input";
import { MatSlideToggle } from "@angular/material/slide-toggle";
import { Router } from "@angular/router";
import {
  AdminService,
  AuthService,
  BarcodeOptions,
  BarcodeScannerService,
  ConfigService,
  Extension,
  Permission,
  PrintService,
  Versions,
  WorkspaceService,
} from "@efaps/pos-library";
import { DateTime } from "luxon";
import { LocalStorageService } from "ngx-localstorage";

import { environment } from "../../../environments/environment";
import { SalesReportDialogComponent } from "../sales-report-dialog/sales-report-dialog.component";
import { PrintDialogComponent } from "@app/shared/print-dialog/print-dialog.component";
import { STOCKTAKING_ACTIVATE } from "@app/util/keys";

@Component({
  selector: "app-admin",
  templateUrl: "./admin.component.html",
  styleUrls: ["./admin.component.scss"],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    MatButton,
    MatSlideToggle,
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatChipGrid,
    MatChipRow,
    MatIcon,
    MatChipRemove,
    MatChipInput,
    LazyElementDynamicDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LazyElementsLoaderService],
})
export class AdminComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private adminService = inject(AdminService);
  private authService = inject(AuthService);
  private configService = inject(ConfigService);
  private barcodeScannerService = inject(BarcodeScannerService);
  private workspaceService = inject(WorkspaceService);
  private printService = inject(PrintService);
  private fb = inject(FormBuilder);
  private dialog = inject(MatDialog);
  private readonly storageService = inject(LocalStorageService);

  appVersion = environment.version;
  minBEVersion = environment.minBEVersion;
  versions = signal<Versions | undefined>(undefined);
  versionEntries = signal<string[][]>([]);

  lazyElements = signal<Extension[]>([]);
  _barcodeOptions: BarcodeOptions | null =
    this.storageService.get<BarcodeOptions>("barcodeOptions");
  barcodeOptionsForm: FormGroup;
  stocktakingActivate = signal(false);
  salesReportActive = signal(false);
  workspaceOid!: string;

  constructor() {
    this.barcodeOptionsForm = this.fb.group({
      latency: "",
      minLength: "",
      endKeys: "",
      validKey: "",
    });
  }

  get hasBarcodeScanner(): boolean {
    return (
      this.barcodeOptions?.latency != undefined ||
      this.barcodeOptions?.minLength != undefined ||
      this.barcodeOptions?.endKeys != undefined ||
      this.barcodeOptions?.validKey != undefined
    );
  }

  ngOnInit() {
    this.adminService.version().subscribe((versions) => {
      this.versions.set(versions);
      const entries: string[][] = [];
      for (const key in versions) {
        if (key != "local" && key != "remote") {
          entries.push([key, versions[key]]);
        }
      }
      this.versionEntries.set(entries);
    });

    this.configService.getExtensions().subscribe({
      next: (extensions) => {
        const exts = extensions.filter(
          (extension) => extension.key === "admin",
        );
        this.lazyElements.set(exts);
      },
    });
    this.configService
      .getSystemConfig<boolean>(STOCKTAKING_ACTIVATE)
      .subscribe({
        next: (value) => {
          this.stocktakingActivate.set(value);
        },
      });

    if (this.hasBarcodeScanner) {
      this.barcodeOptionsForm.setValue(this.barcodeOptions);
    }
    this.barcodeOptionsForm.valueChanges.subscribe({
      next: (values) => {
        this.barcodeOptions = values;
      },
    });

    this.workspaceService.currentWorkspace.subscribe({
      next: (workspace) => {
        if (workspace) {
          this.salesReportActive.set(
            workspace.printCmds.some((x) => x.target === "SALESREPORT"),
          );
          this.workspaceOid = workspace.oid;
        } else {
          this.salesReportActive.set(false);
        }
      },
    });
  }

  ngOnDestroy(): void {
    if (this.hasBarcodeScanner) {
      this.barcodeScannerService.setOptions(this.barcodeOptions);
    }
  }

  reload() {
    this.adminService.reload().subscribe();
  }

  toggleBarcodeScanner() {
    if (this.hasBarcodeScanner) {
      this.barcodeOptions = {};
    } else {
      this.barcodeOptions = this.barcodeScannerService.getDefaultOptions();
      this.barcodeOptionsForm.setValue(this.barcodeOptions);
    }
  }

  addEndKey(event: MatChipInputEvent): void {
    const input = event.chipInput.inputElement;
    const value = event.value;

    if ((value || "").trim()) {
      this.barcodeOptions.endKeys?.push(value.trim());
    }

    if (input) {
      input.value = "";
    }
  }

  removeEndKey(endkey: string): void {
    const index = this.barcodeOptions.endKeys?.indexOf(endkey);

    if (index !== undefined && index >= 0) {
      this.barcodeOptions.endKeys?.splice(index, 1);
    }
  }

  stocktaking() {
    this.router.navigate(["stocktaking"]);
  }

  salesReport() {
    const dialogRef = this.dialog.open(SalesReportDialogComponent);
    dialogRef.afterClosed().subscribe({
      next: (value) => {
        if (value && value.date) {
          const localDate = (value.date as DateTime).toISODate();
          this.dialog.open(PrintDialogComponent, {
            data: this.printService.printSalesReport(
              this.workspaceOid,
              localDate!,
            ),
          });
        }
      },
    });
  }

  get barcodeOptions(): BarcodeOptions {
    return this._barcodeOptions == null ? {} : this._barcodeOptions;
  }

  set barcodeOptions(options: BarcodeOptions) {
    this._barcodeOptions = options;
    this.storageService.set("barcodeOptions", options);
  }

  hasSyncPermission(): boolean {
    return this.authService.hasPermission(Permission.ADMIN_SYNC);
  }
}
