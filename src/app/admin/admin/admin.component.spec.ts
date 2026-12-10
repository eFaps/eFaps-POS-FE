import { LazyElementsLoaderService } from "@angular-extensions/elements";
import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatChipInputEvent } from "@angular/material/chips";
import { MatDialog } from "@angular/material/dialog";
import { By } from "@angular/platform-browser";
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
  Workspace,
  WorkspaceService,
} from "@efaps/pos-library";
import { DateTime } from "luxon";
import { LocalStorageService } from "ngx-localstorage";
import { BehaviorSubject, of } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { environment } from "../../../environments/environment";
import { SalesReportDialogComponent } from "../sales-report-dialog/sales-report-dialog.component";
import { AdminComponent } from "./admin.component";
import { PrintDialogComponent } from "@app/shared/print-dialog/print-dialog.component";
import { STOCKTAKING_ACTIVATE } from "@app/util/keys";

interface SetupOptions {
  syncPermission?: boolean;
  stocktaking?: boolean;
  extensions?: Extension[];
  workspace?: Workspace | undefined;
  storedBarcodeOptions?: BarcodeOptions | null;
}

const defaultBarcodeOptions: BarcodeOptions = {
  latency: 50,
  minLength: 3,
  endKeys: ["Enter"],
  validKey: "^\\w$",
};

const versions: Versions = {
  remote: "Remote1",
  local: "0.1.0",
  library: "1.2.3",
} as Versions;

function workspaceWith(targets: string[]): Workspace {
  return {
    oid: "WS-OID",
    printCmds: targets.map((target) => ({
      printerOid: "PRINTER-OID",
      target,
      targetOid: "TARGET-OID",
    })),
  } as unknown as Workspace;
}

describe("AdminComponent", () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let adminService: { version: Mock; reload: Mock };
  let authService: { hasPermission: Mock };
  let configService: { getExtensions: Mock; getSystemConfig: Mock };
  let barcodeScannerService: { getDefaultOptions: Mock; setOptions: Mock };
  let printService: { printSalesReport: Mock };
  let router: { navigate: Mock };
  let dialog: { open: Mock };
  let storage: Map<string, unknown>;
  let storageService: { get: Mock; set: Mock };
  let loaderService: {
    options: object;
    getElementConfig: Mock;
    loadElement: Mock;
  };
  let workspace$: BehaviorSubject<Workspace | undefined>;

  function setup(options: SetupOptions = {}) {
    adminService = {
      version: vi.fn(() => of(versions)),
      reload: vi.fn(() => of({})),
    };
    authService = {
      hasPermission: vi.fn(() => options.syncPermission ?? true),
    };
    configService = {
      getExtensions: vi.fn(() => of(options.extensions ?? [])),
      getSystemConfig: vi.fn(() => of(options.stocktaking ?? false)),
    };
    barcodeScannerService = {
      getDefaultOptions: vi.fn(() => ({
        ...defaultBarcodeOptions,
        endKeys: [...defaultBarcodeOptions.endKeys!],
      })),
      setOptions: vi.fn(),
    };
    printService = { printSalesReport: vi.fn(() => of([])) };
    router = { navigate: vi.fn() };
    dialog = { open: vi.fn() };
    storage = new Map();
    if (options.storedBarcodeOptions) {
      storage.set("barcodeOptions", options.storedBarcodeOptions);
    }
    storageService = {
      get: vi.fn((key: string) => storage.get(key) ?? null),
      set: vi.fn((key: string, value: unknown) => storage.set(key, value)),
    };
    loaderService = {
      options: {},
      getElementConfig: vi.fn(() => undefined),
      loadElement: vi.fn(() => new Promise(() => undefined)),
    };
    workspace$ = new BehaviorSubject<Workspace | undefined>(options.workspace);

    TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: AdminService, useValue: adminService },
        { provide: AuthService, useValue: authService },
        { provide: ConfigService, useValue: configService },
        { provide: BarcodeScannerService, useValue: barcodeScannerService },
        { provide: PrintService, useValue: printService },
        {
          provide: WorkspaceService,
          useValue: { currentWorkspace: workspace$.asObservable() },
        },
        { provide: Router, useValue: router },
        { provide: MatDialog, useValue: dialog },
        { provide: LocalStorageService, useValue: storageService },
      ],
    });
    TestBed.overrideComponent(AdminComponent, {
      set: {
        providers: [
          { provide: LazyElementsLoaderService, useValue: loaderService },
        ],
      },
    });
    environment.minBEVersion = "0.2.0";
    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll("button"),
    );
  }

  function button(label: string): HTMLButtonElement | undefined {
    return buttons().find((b) => b.textContent?.includes(label));
  }

  function versionsText(): string {
    return fixture.debugElement.query(By.css(".versions")).nativeElement
      .textContent;
  }

  describe("without sync permission", () => {
    beforeEach(() => setup({ syncPermission: false }));

    it("should hide the Reload button if no access", () => {
      expect(button("Reload")).toBeUndefined();
      expect(authService.hasPermission).toHaveBeenCalledWith(
        Permission.ADMIN_SYNC,
      );
    });
  });

  describe("with sync permission", () => {
    beforeEach(() => setup());

    it("should create", () => {
      expect(component).toBeTruthy();
    });

    it("should render the App-Version", () => {
      expect(versionsText()).toContain(`App: ${environment.version}`);
    });

    it("should render the FE-Version", () => {
      expect(versionsText()).toContain("Local BE: 0.1.0");
    });

    it("should render the BE-Version", () => {
      expect(versionsText()).toContain("Cloud: Remote1");
    });

    it("should render the Minium backend version", () => {
      expect(versionsText()).toContain("Minium backend version: 0.2.0");
    });

    it("should render additional versions but not local and remote", () => {
      expect(component.versionEntries()).toEqual([["library", "1.2.3"]]);
      expect(versionsText()).toContain("library: 1.2.3");
    });

    it("should render the Reload button", () => {
      expect(button("Reload")).toBeDefined();
    });

    it("should call the admin service reload on click", () => {
      button("Reload")!.click();
      expect(adminService.reload).toHaveBeenCalledOnce();
    });

    it("should hide the Stocktaking and sales report buttons by default", () => {
      expect(configService.getSystemConfig).toHaveBeenCalledWith(
        STOCKTAKING_ACTIVATE,
      );
      expect(button("Stocktaking")).toBeUndefined();
      expect(button("Reporte de Venta")).toBeUndefined();
    });
  });

  describe("minimum backend version", () => {
    it("should not warn if the backend is up to date", () => {
      setup();
      environment.minBEVersion = "0.1.0";
      fixture = TestBed.createComponent(AdminComponent);
      fixture.detectChanges();
      expect(versionsText()).not.toContain("Minium backend version");
    });
  });

  describe("extensions", () => {
    it("should load only admin extensions", () => {
      setup({
        extensions: [
          { key: "admin", tag: "admin-tag", url: "admin-url" },
          { key: "other", tag: "other-tag", url: "other-url" },
        ],
      });
      expect(component.lazyElements()).toEqual([
        { key: "admin", tag: "admin-tag", url: "admin-url" },
      ]);
      expect(fixture.debugElement.queryAll(By.css(".element")).length).toBe(1);
      expect(loaderService.loadElement).toHaveBeenCalledOnce();
      expect(loaderService.loadElement.mock.calls[0][0]).toBe("admin-url");
    });
  });

  describe("stocktaking", () => {
    beforeEach(() => setup({ stocktaking: true }));

    it("should navigate to stocktaking", () => {
      button("Stocktaking")!.click();
      expect(router.navigate).toHaveBeenCalledWith(["stocktaking"]);
    });
  });

  describe("sales report", () => {
    it("should be inactive if the workspace has no sales report print command", () => {
      setup({ workspace: workspaceWith(["TICKET"]) });
      expect(component.salesReportActive()).toBe(false);
      expect(button("Reporte de Venta")).toBeUndefined();
    });

    it("should become inactive when the workspace is removed", () => {
      setup({ workspace: workspaceWith(["SALESREPORT"]) });
      expect(component.salesReportActive()).toBe(true);
      workspace$.next(undefined);
      expect(component.salesReportActive()).toBe(false);
    });

    it("should print the sales report for the selected date", () => {
      setup({ workspace: workspaceWith(["TICKET", "SALESREPORT"]) });
      const printResponse = of([]);
      printService.printSalesReport.mockReturnValue(printResponse);
      dialog.open.mockReturnValueOnce({
        afterClosed: () => of({ date: DateTime.fromISO("2026-12-01") }),
      });

      button("Reporte de Venta")!.click();

      expect(dialog.open).toHaveBeenNthCalledWith(
        1,
        SalesReportDialogComponent,
      );
      expect(printService.printSalesReport).toHaveBeenCalledWith(
        "WS-OID",
        "2026-12-01",
      );
      expect(dialog.open).toHaveBeenNthCalledWith(2, PrintDialogComponent, {
        data: printResponse,
      });
    });

    it("should not print if the dialog is closed without a date", () => {
      setup({ workspace: workspaceWith(["SALESREPORT"]) });
      dialog.open.mockReturnValueOnce({ afterClosed: () => of(undefined) });

      component.salesReport();

      expect(dialog.open).toHaveBeenCalledOnce();
      expect(printService.printSalesReport).not.toHaveBeenCalled();
    });
  });

  describe("barcode scanner", () => {
    it("should have no scanner override without stored options", () => {
      setup();
      expect(component.hasBarcodeScanner).toBe(false);
      expect(fixture.debugElement.query(By.css("form"))).toBeNull();
    });

    it("should fill the form with stored options", () => {
      setup({ storedBarcodeOptions: { ...defaultBarcodeOptions } });
      expect(component.hasBarcodeScanner).toBe(true);
      expect(component.barcodeOptionsForm.value).toEqual(defaultBarcodeOptions);
      expect(fixture.debugElement.query(By.css("form"))).not.toBeNull();
    });

    it("should activate the default options on toggle", () => {
      setup();
      component.toggleBarcodeScanner();
      expect(component.hasBarcodeScanner).toBe(true);
      expect(component.barcodeOptionsForm.value).toEqual(defaultBarcodeOptions);
      expect(storage.get("barcodeOptions")).toEqual(defaultBarcodeOptions);
    });

    it("should clear the options on toggle", () => {
      setup({ storedBarcodeOptions: { ...defaultBarcodeOptions } });
      component.toggleBarcodeScanner();
      expect(component.hasBarcodeScanner).toBe(false);
      expect(storage.get("barcodeOptions")).toEqual({});
    });

    it("should store form changes", () => {
      setup({ storedBarcodeOptions: { ...defaultBarcodeOptions } });
      component.barcodeOptionsForm.patchValue({ latency: 120 });
      expect(storage.get("barcodeOptions")).toEqual({
        ...defaultBarcodeOptions,
        latency: 120,
      });
    });

    it("should add a trimmed end key and clear the input", () => {
      setup({
        storedBarcodeOptions: { ...defaultBarcodeOptions, endKeys: ["Enter"] },
      });
      const input = document.createElement("input");
      input.value = " Tab ";
      component.addEndKey({
        value: " Tab ",
        chipInput: { inputElement: input },
      } as unknown as MatChipInputEvent);
      expect(component.barcodeOptions.endKeys).toEqual(["Enter", "Tab"]);
      expect(input.value).toBe("");
    });

    it("should ignore blank end keys", () => {
      setup({
        storedBarcodeOptions: { ...defaultBarcodeOptions, endKeys: ["Enter"] },
      });
      component.addEndKey({
        value: "   ",
        chipInput: { inputElement: document.createElement("input") },
      } as unknown as MatChipInputEvent);
      expect(component.barcodeOptions.endKeys).toEqual(["Enter"]);
    });

    it("should remove end keys including the first one", () => {
      setup({
        storedBarcodeOptions: {
          ...defaultBarcodeOptions,
          endKeys: ["Enter", "Tab", "Escape"],
        },
      });
      component.removeEndKey("Tab");
      expect(component.barcodeOptions.endKeys).toEqual(["Enter", "Escape"]);
      component.removeEndKey("Enter");
      expect(component.barcodeOptions.endKeys).toEqual(["Escape"]);
      component.removeEndKey("Unknown");
      expect(component.barcodeOptions.endKeys).toEqual(["Escape"]);
    });

    it("should apply the options to the scanner on destroy", () => {
      setup({ storedBarcodeOptions: { ...defaultBarcodeOptions } });
      fixture.destroy();
      expect(barcodeScannerService.setOptions).toHaveBeenCalledWith(
        defaultBarcodeOptions,
      );
    });

    it("should not touch the scanner on destroy without options", () => {
      setup();
      fixture.destroy();
      expect(barcodeScannerService.setOptions).not.toHaveBeenCalled();
    });
  });
});
