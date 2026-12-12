import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import { MatCardModule } from "@angular/material/card";
import { MatFormField, MatInputModule } from "@angular/material/input";
import { MatListModule } from "@angular/material/list";
import { MatSnackBar } from "@angular/material/snack-bar";
import {
  CreditNote,
  Currency,
  DocumentService,
  Payment,
  PaymentType,
  PosLibraryModule,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";

import { PaymentForm } from "../payment-form";

@Component({
  selector: "app-redeem-credit-note",
  imports: [
    MatButton,
    ReactiveFormsModule,
    MatFormField,
    MatInputModule,
    MatCardModule,
    MatListModule,
    PosLibraryModule,
    TranslatePipe,
  ],
  templateUrl: "./redeem-credit-note.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: "./redeem-credit-note.component.scss",
})
export class RedeemCreditNoteComponent extends PaymentForm {
  documentService = inject(DocumentService);
  private snackBar = inject(MatSnackBar);
  private fb = inject(FormBuilder);
  
  documentForm: any;
  creditNotes = signal<CreditNote[]>([]);

  constructor() {
    super();
    this.documentForm = this.fb.group({
      number: [
        "",
        [Validators.required, Validators.pattern(/^[FB][A-Z\d]{3}-\d{4,}/)],
      ],
    });
  }

  getPayment(): Payment {
    return {
      type: PaymentType.REDEEM_CREDITNOTE,
      amount: 0,
      currency: Currency.PEN,
      exchangeRate: 0,
    };
  }

  retrieve() {
    const number = this.documentForm.value.number as string;

    this.documentService.retrieveCreditNotes(number).subscribe({
      next: (creditNotes) => {
        this.creditNotes.set(creditNotes);
        if (creditNotes.length == 0) {
          this.snackBar.open(
            "No se incontro niguna nota de credito",
            undefined,
            {
              duration: 3000,
            },
          );
        }
      },
      error: () => {
        this.snackBar.open(
          "No se puede buscar por nota de creditos",
          undefined,
          {
            duration: 3000,
          },
        );
      },
    });
  }

  addRedeemPayment(creditNote: CreditNote) {
    if (creditNote) {
      const amount = creditNote.crossTotal;
      const payment = this.getPayment();
      payment.redeemDocOid =
        creditNote.oid == null ? creditNote.id! : creditNote.oid;
      payment.amount = amount;
      this.payments.push(payment);
      this.paymentService.updatePayments(this.payments);
      this.creditNotes.set([]);
    }
  }
}
