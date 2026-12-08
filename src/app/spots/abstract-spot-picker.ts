import { Directive, effect, inject, OnInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import {
  DocStatus,
  DocumentService,
  hasFlag,
  Order,
  PosService,
  Spot,
  SpotConfig,
  WorkspaceFlag,
  WorkspaceService,
} from "@efaps/pos-library";
import { Observable, Observer } from "rxjs";

import { SelectOrderDialogComponent } from "./select-order-dialog/select-order-dialog.component";
import { SpotDialogComponent } from "./spot-dialog/spot-dialog.component";
import { QuantityDialogComponent } from "@shared/quantity-dialog/quantity-dialog.component";

@Directive()
export abstract class AbstractSpotPicker implements OnInit {
  protected router = inject(Router);
  protected posService = inject(PosService);
  protected documentService = inject(DocumentService);
  protected dialog = inject(MatDialog);
  protected workspaceService = inject(WorkspaceService);

  registerGuests = false;

  constructor() {
    effect(() => {
      const ws = this.workspaceService.current();
      if (ws) {
        this.registerGuests = hasFlag(ws, WorkspaceFlag.registerGuests);
      }
    });
  }

  selectSpot(spot: Spot) {
    if (spot.orders && spot.orders.length > 0) {
      if (spot.orders.length > 1) {
        const dialogRef = this.dialog.open(SelectOrderDialogComponent, {
          data: spot.orders,
        });
        dialogRef.afterClosed().subscribe({
          next: (order) => {
            if (order) {
              this.posService.setOrder(order);
              this.router.navigate(["/pos"]);
            }
          },
        });
      } else {
        this.posService.setOrder(spot.orders[0]);
        this.router.navigate(["/pos"]);
      }
    } else {
      if (this.registerGuests) {
        const dialogRef = this.dialog.open(QuantityDialogComponent, {
          data: {
            title: "Registrar comensales",
            label: "Registrar",
          },
        });
        dialogRef.afterClosed().subscribe({
          next: (data) => {
            if (data) {
              this.createAndNavigate(spot, data);
            }
          },
        });
      } else {
        this.createAndNavigate(spot);
      }
    }
  }

  private createAndNavigate(spot: Spot, guests?: number) {
    const order = {
      id: null,
      oid: null,
      number: null,
      currency: this.posService.currency,
      exchangeRate: this.posService.exchangeRate,
      items: [],
      status: DocStatus.OPEN,
      netTotal: 0,
      crossTotal: 0,
      payableAmount: 0,
      taxes: [],
      spot: spot,
      discount: null,
      guests: guests,
    };
    this.documentService.createOrder(order).subscribe((_order) => {
      this.posService.setOrder(_order);
      this.router.navigate(["/pos"]);
    });
  }

  showSwapModal() {
    const dialogRef = this.dialog.open(SpotDialogComponent, {
      data: this.getSpotConfig(),
    });
    dialogRef.afterClosed().subscribe((_result) => {
      if (_result) {
        this.ngOnInit();
      }
    });
  }

  ngOnInit(): void {}

  abstract getSpotConfig(): SpotConfig;

  guests(spot: Spot): number {
    let guests = 0;
    if (spot.orders && spot.orders.length > 0) {
      spot.orders.forEach((it) => {
        if (it.guests) {
          guests = guests + it.guests;
        }
      });
    }
    return guests;
  }

  updateGuests(spot: Spot) {
    return new Observable((observer) => {
      if (spot.orders!.length == 1) {
        const order = spot.orders![0];
        const dialogRef = this.dialog.open(QuantityDialogComponent, {
          data: {
            title: "Registrar comensales",
            label: "Registrar",
            quantity: order.guests,
          },
        });
        dialogRef.afterClosed().subscribe({
          next: (quantity) => {
            if (quantity && quantity != order.guests) {
              order.guests = quantity;
              this.documentService.updateOrder(order).subscribe({
                next: (order) => {
                  observer.next(order);
                  observer.complete();
                },
              });
            } else {
              observer.complete();
            }
          },
        });
      } else if (spot.orders!.length > 1) {
        const dialogRef = this.dialog.open(SelectOrderDialogComponent, {
          data: spot.orders,
        });
        dialogRef.afterClosed().subscribe({
          next: (order) => {
            if (order) {
              const dialogRef = this.dialog.open(QuantityDialogComponent, {
                data: {
                  title: "Registrar comensales",
                  label: "Registrar",
                  quantity: order.guests,
                },
              });
              dialogRef.afterClosed().subscribe({
                next: (quantity) => {
                  if (quantity && quantity != order.guests) {
                    order.guests = quantity;
                    this.documentService.updateOrder(order).subscribe({
                      next: (order) => {
                        observer.next(order);
                        observer.complete();
                      },
                    });
                  } else {
                    observer.complete();
                  }
                },
              });
            } else {
              observer.complete();
            }
          },
        });
      } else {
        observer.complete();
      }
    });
  }
}
