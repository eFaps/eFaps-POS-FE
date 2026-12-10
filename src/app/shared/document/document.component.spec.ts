import {
  provideHttpClient,
  withInterceptorsFromDi,
} from "@angular/common/http";
import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { Router } from "@angular/router";
import {
  AuthService,
  CreditNote,
  Currency,
  DocItem,
  DocStatus,
  Document,
  DocumentService,
  Employee,
  EmployeeRelationType,
  EmployeeService,
  Payable,
  PaymentType,
  Permission,
  PosConfigToken,
  PrintService,
  Product,
  PromoInfo,
  PromotionService,
  Workspace,
  WorkspaceService,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";
import { MockComponent, MockPipe } from "ng-mocks";
import { BehaviorSubject, Observable, of, Subject } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { PartListRelationComponent } from "../part-list-relation/part-list-relation.component";
import { PrintDialogComponent } from "../print-dialog/print-dialog.component";
import { PromoDialogComponent } from "../promo-dialog/promo-dialog.component";
import { DocumentComponent } from "./document.component";

interface SetupOptions {
  document?: Document;
  workspace?: Workspace;
  permitPrint?: boolean;
  permitCreditNote?: boolean;
  showCmd?: boolean;
  adminPermission?: boolean;
  creditNotes?: CreditNote[];
  sourceDoc?: Payable;
  promoInfo?: PromoInfo;
  withDialogRef?: boolean;
  employees?: Record<string, Observable<Employee>>;
  markInvalid?: (item: DocItem) => boolean;
  btnIcon?: (item: DocItem) => string;
}

function item(index: number, description: string, quantity = 1): DocItem {
  return {
    index,
    product: { oid: `P-${index}`, description } as Product,
    quantity,
    netPrice: 10,
    netUnitPrice: 10,
    crossPrice: 11.8,
    crossUnitPrice: 11.8,
    currency: Currency.PEN,
    exchangeRate: 1,
    taxes: [],
  };
}

function doc(overrides: Partial<Document> = {}): Document {
  return {
    type: "INVOICE",
    id: "DOC-ID",
    oid: "DOC-OID",
    number: "F001-1",
    currency: Currency.PEN,
    items: [],
    status: DocStatus.CLOSED,
    netTotal: 0,
    crossTotal: 0,
    exchangeRate: 1,
    payableAmount: 0,
    taxes: [],
    discount: null,
    ...overrides,
  };
}

function payable(overrides: Partial<Payable> = {}): Payable {
  return { ...doc(), balanceOid: "BAL", payments: [], ...overrides };
}

function creditNote(overrides: Partial<CreditNote> = {}): CreditNote {
  return {
    ...payable({ type: "CREDITNOTE", id: "CN-ID", oid: "CN-OID" }),
    sourceDocOid: "SRC-OID",
    ...overrides,
  };
}

function employee(oid: string, firstName: string, surName: string): Employee {
  return { oid, firstName, surName };
}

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

describe("DocumentComponent", () => {
  let component: DocumentComponent;
  let fixture: ComponentFixture<DocumentComponent>;
  let router: { navigate: Mock };
  let dialog: { open: Mock };
  let dialogRef: { close: Mock };
  let authService: { hasPermission: Mock };
  let printService: { printCopy: Mock };
  let documentService: {
    getCreditNotes4SourceDocument: Mock;
    getPayableByIdent: Mock;
  };
  let employeeService: { getEmployee: Mock };
  let promotionService: { getPromotionInfoForDocument: Mock };
  let workspace$: BehaviorSubject<Workspace | undefined>;

  async function setup(options: SetupOptions = {}) {
    router = { navigate: vi.fn() };
    dialog = { open: vi.fn() };
    dialogRef = { close: vi.fn() };
    authService = {
      hasPermission: vi.fn(() => options.adminPermission ?? true),
    };
    printService = { printCopy: vi.fn(() => of([])) };
    documentService = {
      getCreditNotes4SourceDocument: vi.fn(() => of(options.creditNotes ?? [])),
      getPayableByIdent: vi.fn(() => of(options.sourceDoc)),
    };
    employeeService = {
      getEmployee: vi.fn(
        (oid: string) =>
          options.employees?.[oid] ?? of(employee(oid, "First", "Last")),
      ),
    };
    promotionService = {
      getPromotionInfoForDocument: vi.fn(() => of(options.promoInfo)),
    };
    workspace$ = new BehaviorSubject<Workspace | undefined>(
      options.workspace ?? workspaceWith([]),
    );

    TestBed.configureTestingModule({
      imports: [DocumentComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: PosConfigToken, useValue: {} },
        { provide: Router, useValue: router },
        { provide: MatDialog, useValue: dialog },
        { provide: AuthService, useValue: authService },
        {
          provide: WorkspaceService,
          useValue: { currentWorkspace: workspace$.asObservable() },
        },
        { provide: PrintService, useValue: printService },
        { provide: DocumentService, useValue: documentService },
        { provide: EmployeeService, useValue: employeeService },
        { provide: PromotionService, useValue: promotionService },
        ...(options.withDialogRef
          ? [{ provide: MatDialogRef, useValue: dialogRef }]
          : []),
        provideHttpClient(withInterceptorsFromDi()),
      ],
    });
    TestBed.overrideComponent(DocumentComponent, {
      remove: { imports: [TranslatePipe, PartListRelationComponent] },
      add: {
        imports: [
          MockPipe(TranslatePipe, (value: string) => value),
          MockComponent(PartListRelationComponent),
        ],
      },
    });
    fixture = TestBed.createComponent(DocumentComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput("document", options.document ?? doc());
    fixture.componentRef.setInput("permitPrint", options.permitPrint ?? false);
    fixture.componentRef.setInput(
      "permitCreditNote",
      options.permitCreditNote ?? false,
    );
    fixture.componentRef.setInput("showCmd", options.showCmd);
    fixture.componentRef.setInput("markInvalid", options.markInvalid);
    fixture.componentRef.setInput("btnIcon", options.btnIcon);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function render() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function texts(selector: string): string[] {
    return Array.from(el().querySelectorAll(selector)).map(
      (e) => e.textContent?.trim() ?? "",
    );
  }

  function dataRows(): HTMLElement[] {
    return Array.from(el().querySelectorAll("mat-row:not(.details-row)"));
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(el().querySelectorAll("button"));
  }

  function button(label: string): HTMLButtonElement | undefined {
    return buttons().find((b) => b.textContent?.includes(label));
  }

  describe("basic rendering", () => {
    beforeEach(() =>
      setup({
        document: doc({
          items: [item(3, "Third"), item(1, "First"), item(2, "Second")],
        }),
      }),
    );

    it("should create", () => {
      expect(component).toBeTruthy();
    });

    it("should render the title with type and number", () => {
      expect(el().querySelector("h3")?.textContent).toContain("INVOICE");
      expect(el().querySelector("h3")?.textContent).toContain("F001-1");
    });

    it("should render the items sorted by index", () => {
      expect(component.dataSource.data.map((i) => i.index)).toEqual([1, 2, 3]);
      expect(
        texts("mat-row:not(.details-row) .mat-column-productDesc"),
      ).toEqual(["First", "Second", "Third"]);
    });

    it("should not show the cmd column by default", () => {
      expect(component.displayedColumns()).not.toContain("cmd");
      expect(el().querySelector(".mat-column-cmd")).toBeNull();
    });

    it("should not render payments for a non payable document", () => {
      expect(component.isPayable()).toBe(false);
      expect(el().textContent).not.toContain("Pagos:");
    });

    it("should load the promo info for the document", () => {
      expect(promotionService.getPromotionInfoForDocument).toHaveBeenCalledWith(
        "DOC-ID",
      );
      expect(el().querySelector(".totalDiscount")).toBeNull();
    });
  });

  describe("title", () => {
    it("should hide the title if requested", async () => {
      await setup();
      fixture.componentRef.setInput("hideTitle", true);
      await render();
      expect(el().querySelector("h3")).toBeNull();
    });
  });

  describe("payments", () => {
    it("should render the payments of a payable", async () => {
      const document = payable({
        payments: [
          {
            type: PaymentType.CASH,
            amount: 10,
            currency: Currency.PEN,
            exchangeRate: 1,
          },
          {
            type: PaymentType.CARD,
            amount: 5.5,
            currency: Currency.PEN,
            exchangeRate: 1,
            cardTypeId: 1,
            cardLabel: "VISA",
          },
        ],
      });
      await setup({ document });
      expect(component.payments).toHaveLength(2);
      expect(el().textContent).toContain("Pagos:");
      expect(texts(".paymentType")).toEqual(["PAYMENT.CASH:", "VISA:"]);
      expect(texts("span.amount")).toEqual(["10.00", "5.50"]);
    });

    it("should not render the payments section for an empty payment list", async () => {
      await setup({ document: payable() });
      expect(component.isPayable()).toBe(true);
      expect(el().textContent).not.toContain("Pagos:");
    });
  });

  describe("credit notes", () => {
    it("should load the credit notes by oid for a non credit note document", async () => {
      await setup({
        creditNotes: [creditNote({ id: "CN-1", number: "NC01-7" })],
      });
      expect(
        documentService.getCreditNotes4SourceDocument,
      ).toHaveBeenCalledWith("DOC-OID");
      expect(documentService.getPayableByIdent).not.toHaveBeenCalled();
      expect(component.creditNotes()).toHaveLength(1);
      expect(el().textContent).toContain("Nota de Credito NC01-7");
    });

    it("should fall back to the id if the document has no oid", async () => {
      await setup({ document: doc({ oid: null }) });
      expect(
        documentService.getCreditNotes4SourceDocument,
      ).toHaveBeenCalledWith("DOC-ID");
    });

    it("should load the source document for a credit note", async () => {
      await setup({
        document: creditNote(),
        sourceDoc: payable({ number: "F001-5" }),
      });
      expect(
        documentService.getCreditNotes4SourceDocument,
      ).not.toHaveBeenCalled();
      expect(documentService.getPayableByIdent).toHaveBeenCalledWith("SRC-OID");
      expect(component.creditNotes()).toEqual([]);
      expect(component.sourceDoc()?.number).toBe("F001-5");
      expect(el().textContent).toContain("INVOICE: F001-5");
    });

    it("should not load a source document for a credit note without source", async () => {
      await setup({ document: creditNote({ sourceDocOid: "" }) });
      expect(documentService.getPayableByIdent).not.toHaveBeenCalled();
      expect(component.sourceDoc()).toBeUndefined();
    });

    it.todo(
      "should reset the source document when switching from a credit note to another document",
    );
  });

  describe("promo info", () => {
    const promoInfo: PromoInfo = {
      netTotalDiscount: 1,
      crossTotalDiscount: 1.18,
      details: [],
      promotionOids: ["PROMO-1"],
    };

    it("should render the discount and open the promo dialog", async () => {
      await setup({ promoInfo });
      const discount = el().querySelector(".totalDiscount button");
      expect(discount?.textContent).toContain("Descuento:");
      expect(discount?.textContent).toContain("1.18");

      (discount as HTMLButtonElement).click();
      expect(dialog.open).toHaveBeenCalledWith(PromoDialogComponent, {
        data: { promoInfo },
      });
    });
  });

  describe("employee relations", () => {
    it("should render the employee relations with names", async () => {
      await setup({
        document: doc({
          employeeRelations: [
            { employeeOid: "EMP-1", type: EmployeeRelationType.SELLER },
          ],
        }),
        employees: { "EMP-1": of(employee("EMP-1", "Juan", "Perez")) },
      });
      expect(employeeService.getEmployee).toHaveBeenCalledWith("EMP-1");
      expect(component.hasEmployeeRelations()).toBe(true);
      expect(el().textContent).toContain("Empleados:");
      expect(texts(".employeeRealtionType")).toEqual(["SELLER:"]);
      expect(texts(".employee")).toEqual(["Juan Perez"]);
    });

    it("should not render the section without relations", async () => {
      await setup();
      expect(component.hasEmployeeRelations()).toBe(false);
      expect(el().textContent).not.toContain("Empleados:");
    });

    it("should reset the relations when the document changes", async () => {
      await setup({
        document: doc({
          employeeRelations: [
            { employeeOid: "EMP-1", type: EmployeeRelationType.SELLER },
          ],
        }),
        employees: {
          "EMP-1": of(employee("EMP-1", "Juan", "Perez")),
          "EMP-2": of(employee("EMP-2", "Ana", "Lopez")),
        },
      });
      fixture.componentRef.setInput(
        "document",
        doc({
          id: "DOC-2",
          employeeRelations: [
            { employeeOid: "EMP-2", type: EmployeeRelationType.SELLER },
          ],
        }),
      );
      await render();
      expect(component.employeeRelations()).toHaveLength(1);
      expect(texts(".employee")).toEqual(["Ana Lopez"]);

      fixture.componentRef.setInput("document", doc({ id: "DOC-3" }));
      await render();
      expect(component.employeeRelations()).toEqual([]);
      expect(el().textContent).not.toContain("Empleados:");
    });

    it("should ignore late responses for a previous document", async () => {
      const late = new Subject<Employee>();
      await setup({
        document: doc({
          employeeRelations: [
            { employeeOid: "EMP-1", type: EmployeeRelationType.SELLER },
          ],
        }),
        employees: {
          "EMP-1": late,
          "EMP-2": of(employee("EMP-2", "Ana", "Lopez")),
        },
      });
      fixture.componentRef.setInput(
        "document",
        doc({
          id: "DOC-2",
          employeeRelations: [
            { employeeOid: "EMP-2", type: EmployeeRelationType.SELLER },
          ],
        }),
      );
      await render();

      late.next(employee("EMP-1", "Juan", "Perez"));
      await render();

      expect(component.employeeRelations()).toEqual([
        {
          type: EmployeeRelationType.SELLER,
          employee: employee("EMP-2", "Ana", "Lopez"),
        },
      ]);
      expect(texts(".employee")).toEqual(["Ana Lopez"]);
    });
  });

  describe("print copy", () => {
    function printButton(): HTMLButtonElement | null {
      return el().querySelector(".print-container button");
    }

    it("should show the copy button if permitted and a COPY cmd exists", async () => {
      await setup({ permitPrint: true, workspace: workspaceWith(["COPY"]) });
      expect(component.hasCopyPrintCmd()).toBe(true);
      expect(printButton()).not.toBeNull();
    });

    it("should hide the copy button without permission", async () => {
      await setup({ permitPrint: false, workspace: workspaceWith(["COPY"]) });
      expect(printButton()).toBeNull();
    });

    it("should hide the copy button without COPY print cmd", async () => {
      await setup({ permitPrint: true, workspace: workspaceWith(["TICKET"]) });
      expect(component.hasCopyPrintCmd()).toBe(false);
      expect(printButton()).toBeNull();
    });

    it("should print a copy in the print dialog", async () => {
      const document = doc();
      await setup({
        document,
        permitPrint: true,
        workspace: workspaceWith(["COPY"]),
      });
      const response = of([]);
      printService.printCopy.mockReturnValue(response);

      printButton()!.click();

      expect(printService.printCopy).toHaveBeenCalledWith("WS-OID", document);
      expect(dialog.open).toHaveBeenCalledWith(PrintDialogComponent, {
        data: response,
      });
    });
  });

  describe("credit note button", () => {
    function creditNoteButton() {
      return button("Nota de Credito");
    }

    it("should show the button for an invoice with permission and no credit notes", async () => {
      await setup({ permitCreditNote: true });
      expect(component.showCreditNoteBtn).toBe(true);
      expect(authService.hasPermission).toHaveBeenCalledWith(Permission.ADMIN);
      expect(creditNoteButton()).toBeDefined();
    });

    it("should hide the button if not permitted by input", async () => {
      await setup({ permitCreditNote: false });
      expect(creditNoteButton()).toBeUndefined();
    });

    it("should hide the button without ADMIN permission", async () => {
      await setup({ permitCreditNote: true, adminPermission: false });
      expect(component.showCreditNoteBtn).toBe(false);
      expect(creditNoteButton()).toBeUndefined();
    });

    it("should hide the button for tickets", async () => {
      await setup({
        permitCreditNote: true,
        document: doc({ type: "TICKET" }),
      });
      expect(creditNoteButton()).toBeUndefined();
    });

    it("should hide the button for credit notes", async () => {
      await setup({
        permitCreditNote: true,
        document: doc({ type: "CREDITNOTE" }),
      });
      expect(creditNoteButton()).toBeUndefined();
    });

    it("should hide the button if credit notes already exist", async () => {
      await setup({
        permitCreditNote: true,
        creditNotes: [creditNote({ id: "CN-1", number: "NC01-7" })],
      });
      expect(component.showCreditNoteBtn).toBe(false);
      expect(creditNoteButton()).toBeUndefined();
    });

    it("should navigate to the credit note creation", async () => {
      await setup({ permitCreditNote: true });
      creditNoteButton()!.click();
      expect(router.navigate).toHaveBeenCalledWith(["/credit-notes"], {
        queryParams: { sourceId: "DOC-ID", sourceType: "INVOICE" },
      });
    });

    it("should close the surrounding dialog when creating a credit note", async () => {
      await setup({ permitCreditNote: true, withDialogRef: true });
      creditNoteButton()!.click();
      expect(router.navigate).toHaveBeenCalledOnce();
      expect(dialogRef.close).toHaveBeenCalledOnce();
    });
  });

  describe("cmd column", () => {
    const items = [item(1, "First"), item(2, "Second")];

    function cmdButtons(): HTMLButtonElement[] {
      return Array.from(
        el().querySelectorAll("mat-row .mat-column-cmd button"),
      );
    }

    it("should add the cmd column with default icon", async () => {
      await setup({ document: doc({ items }), showCmd: true });
      expect(component.displayedColumns()).toEqual([
        "index",
        "quantity",
        "childQuantity",
        "productDesc",
        "crossUnitPrice",
        "crossPrice",
        "cmd",
      ]);
      expect(cmdButtons()).toHaveLength(2);
      expect(cmdButtons().map((b) => b.textContent?.trim())).toEqual([
        "cancel",
        "cancel",
      ]);
    });

    it("should use the btnIcon input for the icons", async () => {
      await setup({
        document: doc({ items }),
        showCmd: true,
        btnIcon: (i) => (i.index === 1 ? "add" : "remove"),
      });
      expect(cmdButtons().map((b) => b.textContent?.trim())).toEqual([
        "add",
        "remove",
      ]);
    });

    it("should emit itemClick on button click", async () => {
      await setup({ document: doc({ items }), showCmd: true });
      const clicked: DocItem[] = [];
      component.itemClick.subscribe((i) => clicked.push(i));
      cmdButtons()[1].click();
      expect(clicked).toEqual([items[1]]);
    });
  });

  describe("invalid rows", () => {
    it("should mark rows as invalid using the markInvalid input", async () => {
      await setup({
        document: doc({ items: [item(1, "First"), item(2, "Second")] }),
        markInvalid: (i) => i.index === 2,
      });
      expect(
        dataRows().map((r) => r.classList.contains("invalid-row")),
      ).toEqual([false, true]);
    });

    it("should not mark rows without markInvalid input", async () => {
      await setup({ document: doc({ items: [item(1, "First")] }) });
      expect(el().querySelector(".invalid-row")).toBeNull();
    });
  });
});
