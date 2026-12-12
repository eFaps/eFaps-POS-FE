import { CdkDrag, CdkDragEnd } from "@angular/cdk/drag-drop";
import { Component, OnInit, inject, signal } from "@angular/core";
import { MatBadge } from "@angular/material/badge";
import { MatFabButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatTab, MatTabGroup } from "@angular/material/tabs";
import { MatTooltip } from "@angular/material/tooltip";
import { DomSanitizer, SafeStyle } from "@angular/platform-browser";
import {
  DocStatus,
  Floor,
  ImageService,
  Order,
  Spot,
  SpotConfig,
  SpotService,
  SpotsLayout,
} from "@efaps/pos-library";
import { forkJoin } from "rxjs";

import { AbstractSpotPicker } from "../abstract-spot-picker";
import { ReassignDialogComponent } from "@app/orders/reassign-dialog/reassign-dialog.component";
import { QuantityDialogComponent } from "@shared/quantity-dialog/quantity-dialog.component";

@Component({
  selector: "app-extended-spot-picker",
  templateUrl: "./extended-spot-picker.component.html",
  styleUrls: ["./extended-spot-picker.component.scss"],
  imports: [
    MatTabGroup,
    MatTab,
    MatFabButton,
    CdkDrag,
    MatTooltip,
    MatIcon,
    MatIcon,
    MatBadge,
  ],
})
export class ExtendedSpotPickerComponent
  extends AbstractSpotPicker
  implements OnInit
{
  private spotService = inject(SpotService);
  private imageService = inject(ImageService);
  private sanitizer = inject(DomSanitizer);
  private snackBar = inject(MatSnackBar);

  spotsLayout: SpotsLayout | undefined;
  floors = signal<FloorEntry[]>([]);
  editMode = signal<boolean>(false);
  splitMode = signal<boolean>(false);
  guestsMode = signal<boolean>(false);
  reassignMode = signal<boolean>(false);
  sidenav = false;
  images = new Map<string, string>();

  override ngOnInit() {
    this.load();
  }

  load() {
    this.spotService.getLayout().subscribe({
      next: (layout) => {
        this.spotsLayout = layout;
        const entries = layout.floors.map((floor) => {
          return new FloorEntry(floor);
        });
        this.floors.set(entries);
        this.floors().forEach((entry) => {
          this.imageService.getBase64Image(entry.imageOid).subscribe({
            next: (data) => {
              if (data) {
                const url = this.sanitizer.bypassSecurityTrustStyle(
                  "url('" + data + "')",
                );
                entry.image.set(url);
              }
            },
          });
        });
      },
    });
  }

  togglEditMode() {
    this.editMode.set(!this.editMode());
  }

  toggleSplitMode() {
    this.splitMode.set(!this.splitMode());
  }

  toggleGuestsMode() {
    this.guestsMode.set(!this.guestsMode());
  }

  toggleReassignMode() {
    this.reassignMode.set(!this.reassignMode());
  }

  override selectSpot(spot: Spot) {
    if (this.guestsMode()) {
      this.editGuests(spot);
    } else if (this.splitMode()) {
      this.split(spot);
    } else if (this.reassignMode()) {
      this.reassign(spot);
    } else if (!this.editMode()) {
      super.selectSpot(spot);
    }
  }

  dragEnded(event: CdkDragEnd) {
    const spot: Spot = event.source.data;
    const position = event.source.getFreeDragPosition();
    this.spotService.setPosition(spot, position);
  }

  getSpotConfig(): SpotConfig {
    return SpotConfig.EXTENDED;
  }

  getLeft(i: number): string {
    while (i > 9) {
      i = i - 10;
    }
    return i * 60 + "px";
  }

  getTop(i: number) {
    let mul = 0;
    while (i > 9) {
      i = i - 10;
      mul++;
    }
    return mul * 60 + "px";
  }

  private editGuests(spot: Spot) {
    if (spot.orders && spot.orders.length > 0) {
      this.updateGuests(spot).subscribe({
        next: (order) => {
          if (order) {
            this.load();
            this.guestsMode.set(false);
          }
        },
      });
    } else {
      this.snackBar.open("No selecionable", "", {
        duration: 3000,
      });
    }
  }

  private split(spot: Spot) {
    if (spot.orders && spot.orders.length > 0) {
      const dialogRef = this.dialog.open(QuantityDialogComponent, {
        data: {
            title: "Dividir en varios ordenes",
            label: "Dividir",
          },
      });
      dialogRef.afterClosed().subscribe({
        next: (quantity) => {
          this.splitMode.set(false);
          const orders2create = [];
          for (let i = spot.orders!.length; i < quantity; i++) {
            const order: Order = {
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
            };
            orders2create.push(this.documentService.createOrder(order));
          }
          forkJoin(orders2create).subscribe({
            next: (_) => this.load(),
          });
        },
      });
    } else {
      this.snackBar.open("No selecionable", "", {
        duration: 3000,
      });
    }
  }

  private reassign(spot: Spot) {
    if (spot.orders && spot.orders.length > 1) {
      const dialogRef = this.dialog.open(ReassignDialogComponent, {
        minWidth: "80vw",
        minHeight: "200",
        maxHeight: "90vh",
        data: spot,
      });
      dialogRef.afterClosed().subscribe({
        next: (_) => {
          this.reassignMode.set(false);
          this.load();
        },
      });
    } else {
      this.snackBar.open("No selecionable", "", {
        duration: 3000,
      });
    }
  }
}

export class FloorEntry {
  image = signal<SafeStyle>("url('')");
  name: string | undefined;
  spots: Spot[];
  imageOid: string;

  constructor(floor: Floor) {
    this.name = floor.name;
    this.spots = floor.spots;
    this.imageOid = floor.imageOid;
  }
}
