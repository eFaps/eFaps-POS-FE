import { Component, ChangeDetectionStrategy } from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import { MatFormField, MatPrefix } from "@angular/material/form-field";
import { MatGridList, MatGridTile } from "@angular/material/grid-list";
import { MatInput } from "@angular/material/input";
import { Currency, Payment, PaymentType } from "@efaps/pos-library";

import { KeypadComponent } from "../../shared/keypad/keypad.component";
import { PaymentForm } from "../payment-form";

@Component({
  selector: "app-cash",
  templateUrl: "./cash.component.html",
  styleUrls: ["./cash.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatInput,
    MatPrefix,
    MatButton,
    KeypadComponent,
    MatGridList,
    MatGridTile,
  ],
})
export class CashComponent extends PaymentForm {
  getPayment(): Payment {
    return {
      type: PaymentType.CASH,
      amount: 0,
      currency: Currency.PEN,
      exchangeRate: 0,
    };
  }

  addNumber(_number: number) {
    const amount =
      this.utilsService.parse(this.paymentForm.value.amount) + _number;
    const amountStr = this.utilsService.toString(amount);
    this.paymentForm.patchValue({ amount: amountStr });
  }
}
