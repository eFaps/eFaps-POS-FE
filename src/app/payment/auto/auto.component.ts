import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatFormField, MatPrefix } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { MatRadioButton, MatRadioGroup } from "@angular/material/radio";
import {
  CollectOrder,
  CollectService,
  Collector,
  Currency,
  MsgService,
  Payment,
  PaymentType,
} from "@efaps/pos-library";

import { KeypadComponent } from "../../shared/keypad/keypad.component";
import { PaymentForm } from "../payment-form";
import { FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { AmountComponent } from "@app/payment/amount/amount.component";

@Component({
  selector: "app-auto",
  templateUrl: "./auto.component.html",
  styleUrls: ["./auto.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatFormField,
    ReactiveFormsModule,
    MatInput,
    MatPrefix,
    MatButton,
    KeypadComponent,
    MatRadioGroup,
    MatRadioButton,
    MatProgressSpinner,
    AmountComponent
  ],
})
export class AutoComponent extends PaymentForm {
  private collectService = inject(CollectService);
  private msgService = inject(MsgService);
  private fb = inject(FormBuilder);

  collecting = signal(false);
  collectors = signal<Collector[]>([]);
  mappingKey = "";
  collectOrderId = "";
  buttonTimeout = signal(false);
  paymentType = PaymentType.ELECTRONIC;


  public paymentForm: FormGroup;

  constructor() {
    super()
    this.paymentForm = this.fb.group({
      card: [],
    });
  }

  override ngOnInit() {
    super.ngOnInit();
    this.subscription$.add(
      this.collectService.getCollectors().subscribe({
        next: (collectors) => {
          this.collectors.set(collectors);
          // this.paymentForm.patchValue({ collectorFrmCtrl: collectors[0] });
        },
      }),
    );
  }

  getPayment(): Payment {
    return {
      type: this.paymentType,
      amount: 0,
      currency: Currency.PEN,
      exchangeRate: 0,
      mappingKey: this.mappingKey,
      collectOrderId: this.collectOrderId,
    };
  }

  override addPayment() {
    const amount = this.utilsService.parse(this.quantityDisplay());
    if (amount > 0) {
      this.buttonTimeout.set(true);
      this.collecting.set(true);
      this.collectService
        .startCollect(
          "KEY",
          amount,
          Currency.PEN,
          {},
          this.document.id!,
        )
        .subscribe({
          next: (startCollectResp) =>
            this.listenForPayment(startCollectResp.collectOrderId),
          error: (err) => {
            console.log(err);
          },
        });
      setTimeout(() => {
        this.buttonTimeout.set(false);
      }, 3000);
    }
  }

  private listenForPayment(collectOrderId: string) {
    this.subscription$.add(
      this.msgService.subscribeToCollectOrder(collectOrderId).subscribe({
        next: (data) => {
          switch (data.body) {
            case "SUCCESS":
              this.updatePayment4Collection(collectOrderId);
              break;
            case "CANCELED":
              this.collecting.set(false);
              break;
            case "PENDING":
            default:
          }
        },
      }),
    );
  }

  private updatePayment4Collection(collectOrderId: string) {
    if (this.collecting()) {
      this.collecting.set(false);
      this.collectService.getCollectOrder(collectOrderId).subscribe({
        next: (order) => {
          this.evalPaymentType(order);
          //this.paymentForm.patchValue({ amount: order.collected!.toString() });
          this.mappingKey = order.collectorKey!;
          this.collectOrderId = collectOrderId;
          super.addPayment();
          // reset the payment
          this.mappingKey = "";
          this.collectOrderId = "";
          this.paymentType = PaymentType.ELECTRONIC;
        },
      });
    }
  }

  private evalPaymentType(order: CollectOrder) {
    if (order.additionalInfo && order.additionalInfo.PaymentType) {
      switch (order.additionalInfo.PaymentType) {
        case "CARD":
          this.paymentType = PaymentType.CARD;
          break;
        case "ELECTRONIC":
          this.paymentType = PaymentType.ELECTRONIC;
          break;
        case "CASH":
          this.paymentType = PaymentType.CASH;
          break;
        case "CHANGE":
          this.paymentType = PaymentType.CHANGE;
          break;
        case "FREE":
          this.paymentType = PaymentType.FREE;
          break;
      }
    }
  }
}
