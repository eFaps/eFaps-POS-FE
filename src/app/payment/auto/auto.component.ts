import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy,
  TemplateRef,
  viewChild,
} from "@angular/core";
import { FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import {
  MatDialog,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
} from "@angular/material/dialog";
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
import { AmountComponent } from "@app/payment/amount/amount.component";

@Component({
  selector: "app-auto",
  templateUrl: "./auto.component.html",
  styleUrls: ["./auto.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatRadioGroup,
    MatRadioButton,
    MatProgressSpinner,
    AmountComponent,
    MatDialogActions,
    MatDialogContent,
  ],
})
export class AutoComponent extends PaymentForm {
  private fb = inject(FormBuilder);
  private dialog = inject(MatDialog);

  private collectService = inject(CollectService);
  private msgService = inject(MsgService);

  modalTemplate = viewChild.required<TemplateRef<unknown>>("modalTemplate");

  dialogRef?: MatDialogRef<unknown, unknown>;

  collectors = signal<Collector[]>([]);
  mappingKey = "";
  collectOrderId = "";
  paymentType = PaymentType.ELECTRONIC;

  public paymentForm: FormGroup;
  interuptId?: string;

  constructor() {
    super();
    this.paymentForm = this.fb.group({
      collectorFrmCtrl: [],
    });
  }

  override ngOnInit() {
    super.ngOnInit();
    this.subscription$.add(
      this.collectService.getCollectors().subscribe({
        next: (collectors) => {
          this.collectors.set(collectors);
          this.paymentForm.patchValue({ collectorFrmCtrl: collectors[0] });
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
    const key = this.paymentForm.value.collectorFrmCtrl.key;
    if (amount > 0 && key) {
      this.openModal();
      this.collectService
        .startCollect(key, amount, Currency.PEN, {}, this.document.id!)
        .subscribe({
          next: (startCollectResp) => {
            this.listenForPayment(startCollectResp.collectOrderId);
            this.interuptId = startCollectResp.collectOrderId;
          },
          error: (err) => {
            console.log(err);
          },
        });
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
            case "PENDING":
              break;
            default:
              this.closeModal();
          }
        },
      }),
    );
  }

  private updatePayment4Collection(collectOrderId: string) {
    if (this.dialogRef) {
      this.closeModal();
      this.collectService.getCollectOrder(collectOrderId).subscribe({
        next: (order) => {
          this.evalPaymentType(order);
          this.quantityDisplay.set(order.collected!.toString());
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

  openModal() {
    this.dialogRef = this.dialog.open(this.modalTemplate(), {
      width: "200px",
      height: "300px",
      disableClose: true,
    });
  }

  closeModal() {
    this.dialogRef?.close();
    this.dialogRef = undefined;
  }

  interrupt() {
    if (this.interuptId) {
      this.collectService.cancelCollectOrder(this.interuptId).subscribe({
        next: (data) => console.log(data),
      });
    }
  }
}
