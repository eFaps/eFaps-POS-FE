import { CdkDrag, CdkDragEnd } from "@angular/cdk/drag-drop";
import {
  Component,
  OnInit,
  inject,
  signal
} from "@angular/core";
import { MatFabButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatTab, MatTabGroup } from "@angular/material/tabs";
import { MatTooltip } from "@angular/material/tooltip";
import { DomSanitizer } from "@angular/platform-browser";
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
import { TranslatePipe } from "@ngx-translate/core";
import { forkJoin } from "rxjs";

import { AbstractSpotPicker } from "../abstract-spot-picker";
import { SplitDialogComponent } from "../split-dialog/split-dialog.component";
import { MatBadge } from "@angular/material/badge";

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
    TranslatePipe,
    MatIcon,
    MatBadge
  ],
})
export class ExtendedSpotPickerComponent
  extends AbstractSpotPicker
  implements OnInit {
  private spotService = inject(SpotService);
  private imageService = inject(ImageService);
  private sanitizer = inject(DomSanitizer);
  private snackBar = inject(MatSnackBar);

  spotsLayout: SpotsLayout | undefined;
  floors = signal<Floor[]>([]);
  editMode = signal<boolean>(false);
  splitMode = signal<boolean>(false);
  guestsMode = signal<boolean>(false);
  sidenav = false;
  images = new Map<string, string>();

  override ngOnInit() {
    this.load();
  }

  load() {
    this.spotService.getLayout().subscribe({
      next: (layout) => {
        this.spotsLayout = layout;
        this.floors.set(layout.floors);
        this.floors().forEach((floor) => {
          this.imageService.getBase64Image(floor.imageOid).subscribe({
            next: (data) => this.images.set(floor.imageOid, data ? data : ""),
          });
        });
      },
    });
  }

  image(floor: Floor) {
    if (this.images.has(floor.imageOid)) {
      return this.sanitizer.bypassSecurityTrustStyle(
        "url('" + this.images.get(floor.imageOid) + "')",
      );
    }
    return "url('')";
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

  override selectSpot(spot: Spot) {
    if (this.guestsMode()) {
      if (spot.orders && spot.orders.length > 0) {
        this.updateGuests(spot).subscribe({
          next: order => {
            if (order) {
              this.load();
              this.guestsMode.set(false)
            }
          }
        })
      } else {
        this.snackBar.open("No selecionable", "", {
          duration: 3000,
        });
      }
    } else if (this.splitMode()) {
      if (spot.orders && spot.orders.length > 0) {
        const dialogRef = this.dialog.open(SplitDialogComponent, {
          data: spot,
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
              next: (_) => {
                this.spotService.getLayout().subscribe({
                  next: (layout) => {
                    this.spotsLayout = layout;
                    this.floors.set(layout.floors);
                    this.router.navigate(["/spots"]);
                  },
                });
              },
            });
          },
        });
      } else {
        this.snackBar.open("No selecionable", "", {
          duration: 3000,
        });
      }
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
}
