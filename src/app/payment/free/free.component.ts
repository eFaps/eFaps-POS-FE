import { Component, ChangeDetectionStrategy } from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import { Currency, Payment, PaymentType } from "@efaps/pos-library";

import { PaymentForm } from "../payment-form";
import { AmountComponent } from "@app/payment/amount/amount.component";

@Component({
  selector: "app-free",
  templateUrl: "./free.component.html",
  styleUrls: ["./free.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButton, AmountComponent],
})
export class FreeComponent extends PaymentForm {
  getPayment(): Payment {
    return {
      type: PaymentType.FREE,
      amount: 0,
      currency: Currency.PEN,
      exchangeRate: 0,
    };
  }
}
