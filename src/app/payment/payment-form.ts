import {
  Directive,
  inject,
  Input,
  OnDestroy,
  OnInit,
  signal,
} from "@angular/core";
import {
  Document,
  Payment,
  PaymentService,
  UtilsService,
} from "@efaps/pos-library";
import { Subscription } from "rxjs";

@Directive()
export abstract class PaymentForm implements OnInit, OnDestroy {
  protected paymentService = inject(PaymentService);
  protected utilsService = inject(UtilsService);

  protected payments: Payment[] = [];
  @Input() protected change = 0;
  public currency: string;
  protected subscription$ = new Subscription();
  protected document!: Document;

  quantityDisplay = signal<string>("0.00");

  constructor() {
    this.currency = this.utilsService.getCurrencySymbol("PEN");
  }

  ngOnInit() {
    this.subscription$.add(
      this.paymentService.currentDocument.subscribe(
        (_doc) => (this.document = _doc!),
      ),
    );
    this.subscription$.add(
      this.paymentService.currentPayments.subscribe(
        (_payments) => (this.payments = _payments),
      ),
    );
    this.subscription$.add(
      this.paymentService.currentTotal.subscribe((_total) => {
        let payableAmount = 0;
        if (this.document) {
          payableAmount = this.document.payableAmount
            ? this.document.payableAmount
            : this.document.crossTotal;
        }
        this.change = this.document ? _total - payableAmount : _total;
      }),
    );
  }

  ngOnDestroy(): void {
    this.subscription$.unsubscribe();
  }

  setNumber(number: string) {
    let amount: string;
    switch (number) {
      case "clear":
        amount = "0";
        break;
      case "Backspace":
        {
          const current = this.quantityDisplay();
          if (current.length > 1) {
            amount = current.slice(0, -1);
          } else {
            amount = current;
          }
        }
        break;
      default:
        amount = "" + this.quantityDisplay() + number;
        break;
    }
    amount = amount.replace(/\./g, "").replace(/,/g, "").replace(/^0+/, "");
    if (amount.length > 2) {
      amount =
        amount.substring(0, amount.length - 2) +
        "." +
        amount.substring(amount.length - 2);
    } else if (amount.length === 1) {
      amount = "0.0" + amount;
    } else {
      amount = "0." + amount;
    }

    const amountNum = this.utilsService.parse(amount);
    const amountStr = this.utilsService.toString(amountNum);
    this.quantityDisplay.set(amountStr);
  }

  setChange() {
    if (this.change < 0) {
      const amountStr = this.utilsService.toString(-this.change);
      this.quantityDisplay.set(amountStr);
    }
  }

  addPayment() {
    const amount = this.utilsService.parse(this.quantityDisplay());
    if (amount > 0) {
      const payment = this.getPayment();
      payment.amount = amount;
      this.payments.push(payment);
      this.paymentService.updatePayments(this.payments);
      this.setNumber("clear");
    }
  }

  abstract getPayment(): Payment;
}
