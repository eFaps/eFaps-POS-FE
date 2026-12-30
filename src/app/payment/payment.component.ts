import { NgClass } from "@angular/common";
import {
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
} from "@angular/core";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import {
  MatButton,
  MatFabButton,
  MatIconButton,
} from "@angular/material/button";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatDivider, MatList, MatListItem } from "@angular/material/list";
import { MatRadioButton, MatRadioGroup } from "@angular/material/radio";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatTabGroup } from "@angular/material/tabs";
import { Router } from "@angular/router";
import {
  Balance,
  BalanceService,
  ConfigService,
  Contact,
  ContactService,
  Currency,
  DocStatus,
  Document,
  DocumentService,
  DocumentType,
  Employee,
  EmployeeRelationType,
  EmployeeService,
  IdentificationType,
  Invoice,
  Payment,
  PaymentService,
  PaymentType,
  PosLibraryModule,
  PrintService,
  Receipt,
  Ticket,
  WorkspaceFlag,
  WorkspaceService,
  hasFlag,
} from "@efaps/pos-library";
import { TranslatePipe, TranslateService } from "@ngx-translate/core";
import { LocalStorageService } from "ngx-localstorage";
import { PartialObserver, Subject, Subscription, debounceTime } from "rxjs";

import { ConfirmDialogComponent } from "../shared/confirm-dialog/confirm-dialog.component";
import { DocumentComponent } from "../shared/document/document.component";
import {
  EmployeeDialogComponent,
  EmployeeDialogData,
} from "../shared/employee-dialog/employee-dialog.component";
import { NoteDialogComponent } from "../shared/note-dialog/note-dialog.component";
import { PrintDialogComponent } from "../shared/print-dialog/print-dialog.component";
import { AssignContactDialogComponent } from "./assign-contact-dialog/assign-contact-dialog.component";
import { DiscountComponent } from "./discount/discount.component";
import { PaymentTypeComponent } from "./payment-type/payment-type.component";
import { SuccessDialogComponent } from "./success-dialog/success-dialog.component";
import { PAYABLE_ACTIVATENOTE, PAYMENT_REQUIRE } from "@app/util/keys";

@Component({
  selector: "app-payment",
  templateUrl: "./payment.component.html",
  styleUrls: ["./payment.component.scss"],
  imports: [
    MatRadioGroup,
    ReactiveFormsModule,
    FormsModule,
    MatRadioButton,
    DocumentComponent,
    MatFabButton,
    MatIcon,
    PaymentTypeComponent,
    MatDivider,
    MatList,
    MatListItem,
    MatIconButton,
    NgClass,
    MatButton,
    PosLibraryModule,
    TranslatePipe,
  ],
})
export class PaymentComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private translateService = inject(TranslateService);
  private workspaceService = inject(WorkspaceService);
  private documentService = inject(DocumentService);
  private balanceService = inject(BalanceService);
  private printService = inject(PrintService);
  private contactService = inject(ContactService);
  private employeeService = inject(EmployeeService);
  private configService = inject(ConfigService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  paymentService = inject(PaymentService);
  private readonly storageService = inject(LocalStorageService);

  @ViewChild(MatTabGroup, { static: true }) tabGroup!: MatTabGroup;
  @ViewChild(DocumentComponent, { static: true })
  documentComponent!: DocumentComponent;
  _selectedPaymentTypeItem: number | null = this.storageService.get<number>(
    "selectedPaymentTypeItem",
  );
  DocumentType = DocumentType;
  PaymentType = PaymentType;
  document = signal<Document>({
    id: null,
    oid: null,
    number: null,
    currency: Currency.PEN,
    items: [],
    status: DocStatus.OPEN,
    netTotal: 0,
    crossTotal: 0,
    exchangeRate: 0,
    payableAmount: 0,
    taxes: [],
    discount: null,
  });
  payments = signal<Payment[]>([]);
  total = signal<number>(0);
  change = signal<number>(0);

  docType: DocumentType = DocumentType.RECEIPT;
  docTypes: DocumentType[] = [];

  contact = signal<Contact | undefined>(undefined);

  workspaceOid!: string;
  balance!: Balance;
  note: string | undefined;

  allowPrintPreliminary = signal<boolean>(true);
  allowAssignSeller = signal<boolean>(true);
  activateNote = signal<boolean>(true);
  seller = signal<Employee | undefined>(undefined);

  submitDisabled = signal<boolean>(false);
  requirePrintJob = false;

  private subscriptions$ = new Subscription();
  private printTicket = false;

  private requirePayment = false;
  private submitClicked = new Subject<void>();

  constructor() {
    this.submitClicked
      .pipe(debounceTime(200))
      .subscribe(() => this.createDocument());
  }

  ngOnInit() {
    this.paymentService.updatePayments([]);
    this.subscriptions$.add(
      this.paymentService.currentDocument.subscribe((doc) => {
        // keep null after reset, an empty object would be rendered as a document
        this.document.set(doc ? { ...doc } : doc!);
        this.documentComponent.document.set(doc!);
        if (this.document()) {
          if (this.document().contactOid) {
            if (this.document().contact) {
              this.contact.set(this.document().contact);
            } else {
              this.contactService
                .getContact(this.document().contactOid!)
                .subscribe({
                  next: (contact) => this.contact.set(contact),
                });
            }
          }
          if (this.document().employeeRelations) {
            const relations = this.document().employeeRelations!.filter(
              (relation) => {
                return relation.type == EmployeeRelationType.SELLER;
              },
            );
            if (relations.length > 0) {
              this.subscriptions$.add(
                this.employeeService
                  .getEmployee(relations[0].employeeOid)
                  .subscribe({
                    next: (employee) => {
                      if (employee) {
                        this.seller.set(employee);
                      } else {
                        this.seller.set(undefined);
                      }
                    },
                  }),
              );
            }
          }
        }
      }),
    );
    this.subscriptions$.add(
      this.paymentService.currentPayments.subscribe((payments) =>
        this.payments.set(payments),
      ),
    );
    this.subscriptions$.add(
      this.balanceService.currentBalance.subscribe(
        (balance) => (this.balance = balance!),
      ),
    );
    this.subscriptions$.add(
      this.paymentService.currentTotal.subscribe((total) => {
        this.total.set(total);
        let payableAmount = 0;
        if (this.document()) {
          payableAmount = this.document().payableAmount
            ? this.document().payableAmount
            : this.document().crossTotal;
        }
        this.change.set(this.document() ? total - payableAmount : total);
      }),
    );
    this.subscriptions$.add(
      this.workspaceService.currentWorkspace.subscribe((workspace) => {
        if (workspace) {
          this.workspaceOid = workspace.oid;
          this.allowAssignSeller.set(
            hasFlag(workspace, WorkspaceFlag.assignSeller),
          );
          this.allowPrintPreliminary.set(
            workspace.printCmds.some((x) => x.target === "PRELIMINARY"),
          );
          this.requirePrintJob =
            hasFlag(workspace.flags, WorkspaceFlag.jobOnPayment) &&
            workspace.printCmds.some((x) => x.target === "JOB");
          this.printTicket = workspace.printCmds.some(
            (x) => x.target === "TICKET",
          );
          this.docTypes = [];
          workspace.docTypes.forEach((_value) => {
            if (_value != DocumentType.CREDITNOTE) {
              this.docTypes.push(_value);
            }
          });
          if (this.docTypes.findIndex((x) => x == DocumentType.RECEIPT) < 0) {
            this.docType = this.docTypes[0];
          }
        }
      }),
    );
    this.subscriptions$.add(
      this.configService.getSystemConfig<boolean>(PAYMENT_REQUIRE).subscribe({
        next: (value) => {
          if (value != null) {
            this.requirePayment = value;
          } else {
            this.requirePayment = false;
          }
        },
      }),
    );
    this.subscriptions$.add(
      this.configService
        .getSystemConfig<boolean>(PAYABLE_ACTIVATENOTE)
        .subscribe({
          next: (value) => {
            if (value != null) {
              this.activateNote.set(value);
            } else {
              this.activateNote.set(false);
            }
          },
        }),
    );
  }

  ngOnDestroy() {
    this.subscriptions$.unsubscribe();
  }

  validate() {
    let ret = true;
    if (DocumentType.INVOICE === this.docType && this.contact() == undefined) {
      this.snackBar.open(
        this.translateService.instant("PAYMENT.NOCONTACTMSG"),
        "",
        { duration: 3000 },
      );
      ret = false;
    } else if (
      DocumentType.INVOICE === this.docType &&
      this.contact() &&
      this.contact()!.idType != IdentificationType.RUC
    ) {
      this.snackBar.open(
        "Solo se puede generar facturas con un número de RUC válido.",
        "",
        { duration: 3000 },
      );
      ret = false;
    } else if (
      DocumentType.RECEIPT === this.docType &&
      this.contact() == undefined &&
      this.document().crossTotal > 700
    ) {
      this.snackBar.open(
        this.translateService.instant("PAYMENT.NOCONTACTMSG"),
        "",
        { duration: 3000 },
      );
      ret = false;
    }
    if (this.requirePayment && this.change() < 0) {
      this.snackBar.open("Falta de pago", "", { duration: 3000 });
      ret = false;
    }

    return ret;
  }

  submitDocument() {
    this.submitDisabled.set(true);
    this.submitClicked.next();
  }

  private createDocument() {
    if (this.validate()) {
      if (this.change() !== 0) {
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
          width: "300px",
          data: {
            title: this.translateService.instant("PAYMENT.CONFIRM-CLOSE"),
          },
        });
        dialogRef.afterClosed().subscribe((result) => {
          if (result) {
            this.executeCreateDocument();
          } else {
            this.submitDisabled.set(false);
          }
        });
      } else {
        this.executeCreateDocument();
      }
    } else {
      this.submitDisabled.set(false);
    }
  }

  private executeCreateDocument() {
    const payments = this.payments();
    if (this.change() !== 0) {
      payments.push({
        type: PaymentType.CHANGE,
        amount: this.change(),
        currency: this.document().currency,
        exchangeRate: this.document().exchangeRate,
      });
    }
    const payable = {
      id: null,
      oid: null,
      number: null,
      currency: this.document().currency,
      exchangeRate: this.document().exchangeRate,
      items: this.document().items,
      status: DocStatus.OPEN,
      payments: payments,
      netTotal: this.document().netTotal,
      crossTotal: this.document().crossTotal,
      payableAmount: this.document().payableAmount,
      taxes: this.document().taxes,
      contactOid: this.contact()
        ? this.contact()!.oid
          ? this.contact()!.oid
          : this.contact()!.id
        : null,
      workspaceOid: this.workspaceOid,
      balanceOid: this.balance.oid ? this.balance.oid : this.balance.id,
      discount: this.document().discount,
      employeeRelations: this.seller()
        ? [
            {
              employeeOid: this.seller()!.oid,
              type: EmployeeRelationType.SELLER,
            },
          ]
        : undefined,
      note: this.note,
    };

    switch (this.docType) {
      case DocumentType.RECEIPT:
        this.documentService
          .createReceipt(this.document().id!, payable as Receipt)
          .subscribe(this.getObserver<Receipt>(DocumentType.RECEIPT));
        break;
      case DocumentType.INVOICE:
        this.documentService
          .createInvoice(this.document().id!, payable as Invoice)
          .subscribe(this.getObserver<Invoice>(DocumentType.INVOICE));
        break;
      case DocumentType.TICKET:
        this.documentService
          .createTicket(this.document().id!, payable as Ticket)
          .subscribe(this.getObserver<Ticket>(DocumentType.TICKET));
        break;
    }
  }

  private getObserver<T extends Document>(
    type: DocumentType,
  ): PartialObserver<T> {
    return {
      next: (doc) => {
        this.showSuccess(doc, type)
          .afterClosed()
          .subscribe({
            next: () => {
              this.router.navigate(["/pos"]);
            },
          });
        this.paymentService.reset();
      },
      error: (response) => {
        if (response && response.error && response.error.status) {
          this.snackBar.open(
            this.translateService.instant("PAYMENT." + response.error.status),
            "",
            { duration: 3000 },
          );
        } else {
          this.snackBar.open(
            this.translateService.instant("PAYMENT.UNKNOWNERROR"),
            "",
            { duration: 3000 },
          );
        }
      },
    };
  }

  showSuccess(
    document: Document,
    docType: DocumentType,
  ): MatDialogRef<SuccessDialogComponent> {
    return this.dialog.open(SuccessDialogComponent, {
      width: "450px",
      disableClose: false,
      data: {
        document: document,
        docType: docType,
        change: this.change(),
        currency: this.paymentService.currency,
        print: this.printTicket,
        workspaceOid: this.workspaceOid,
        order: this.document(),
        job: this.requirePrintJob,
      },
    });
  }

  delPayment(payment: Payment) {
    const payments = this.payments();
    const index: number = payments.indexOf(payment);
    if (index !== -1) {
      payments.splice(index, 1);
    }
    this.paymentService.updatePayments(payments);
  }

  selectContact(_contact: Contact) {
    this.contact.set(_contact);
  }

  setDocType(_docTypeIdx: DocumentType) {
    // intentionally a no-op: the selected type is bound via [(ngModel)]="docType"
  }

  printPreliminary() {
    this.dialog.open(PrintDialogComponent, {
      data: this.printService.printPreliminary(
        this.workspaceOid,
        this.document(),
      ),
    });
  }

  selectPaymentType(_index: number) {
    this.selectedPaymentTypeItem = _index;
  }

  showDiscount() {
    // check if the attribute exist,it can be null or undefined
    if ("discount" in this.document()) {
      this.dialog
        .open(DiscountComponent, {
          data: this.document(),
        })
        .afterClosed()
        .subscribe({
          next: () => {
            this.paymentService.calculateTotals(this.payments());
          },
        });
    }
  }

  assignSeller() {
    const data: EmployeeDialogData = {
      titel: "Assignar Vendedor",
      employee: this.seller(),
    };
    const ref = this.dialog.open(EmployeeDialogComponent, {
      width: "400px",
      data,
    });
    ref.afterClosed().subscribe({
      next: (employee) => {
        if (employee) {
          this.seller.set(employee);
        } else if (employee === null) {
          this.seller.set(undefined);
        }
      },
    });
  }

  addNote() {
    const ref = this.dialog.open(NoteDialogComponent, {
      width: "400px",
      data: this.note,
    });
    ref.afterClosed().subscribe({
      next: (content) => {
        if (content) {
          this.note = content;
        } else if (content === null) {
          this.note = undefined;
        }
      },
    });
  }

  get selectedPaymentTypeItem(): number {
    return this._selectedPaymentTypeItem == null
      ? 0
      : this._selectedPaymentTypeItem;
  }

  set selectedPaymentTypeItem(value: number) {
    this._selectedPaymentTypeItem = value;
    this.storageService.set("selectedPaymentTypeItem", value);
  }

  assignContact() {
    const ref = this.dialog.open(AssignContactDialogComponent, {
      data: this.note,
    });
    ref.afterClosed().subscribe({
      next: (contact: Contact | undefined) => {
        this.contact.set(contact);
      },
    });
  }
}
