import { NgStyle } from "@angular/common";
import {
  AfterContentChecked,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  effect,
  inject,
  signal,
  ElementRef,
  viewChild,
  AfterViewInit,
} from "@angular/core";
import { MatButton, MatFabButton } from "@angular/material/button";
import { MatButtonToggle } from "@angular/material/button-toggle";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatSnackBar } from "@angular/material/snack-bar";
import { Router } from "@angular/router";
import {
  AuthService,
  BarcodeScannerService,
  Contact,
  ContactService,
  Item,
  MsgService,
  PartListService,
  PosLayout,
  PosService,
  Product,
  ProductService,
  WorkspaceFlag,
  WorkspaceService,
  hasFlag,
} from "@efaps/pos-library";
import { LocalStorageService } from "ngx-localstorage";
import { Subscription, combineLatest } from "rxjs";
import { skip } from "rxjs/operators";

import { KeypadService } from "../services";
import { PosSyncService } from "../services/pos-sync.service";
import { KeypadComponent } from "../shared/keypad/keypad.component";
import { CategorySelectComponent } from "./category-select/category-select.component";
import { CommandsComponent } from "./commands/commands.component";
import { ContactDialogComponent } from "./contact-dialog/contact-dialog.component";
import { ProductGridComponent } from "./product-grid/product-grid.component";
import { ProductListComponent } from "./product-list/product-list.component";
import { TicketComponent } from "./ticket/ticket.component";
import { TotalsComponent } from "./totals/totals.component";

@Component({
  selector: "app-pos",
  templateUrl: "./pos.component.html",
  styleUrls: ["./pos.component.scss"],
  imports: [
    NgStyle,
    MatButton,
    ProductGridComponent,
    ProductListComponent,
    MatFabButton,
    MatIcon,
    MatButtonToggle,
    KeypadComponent,
    TicketComponent,
    TotalsComponent,
    CommandsComponent,
  ],
})
export class PosComponent
  implements AfterContentChecked, OnInit, OnDestroy, AfterViewInit
{
  private stickyTriggerDiv =
    viewChild.required<ElementRef<HTMLDivElement>>("stickyTriggerDiv");
  private commandsComponent =
    viewChild.required<CommandsComponent>(CommandsComponent);

  divHeight = signal(0);

  workspaceService = inject(WorkspaceService);
  private posService = inject(PosService);
  private msgService = inject(MsgService);
  private authService = inject(AuthService);
  private barcodeScannerService = inject(BarcodeScannerService);
  private productService = inject(ProductService);
  private partListService = inject(PartListService);
  private posSyncService = inject(PosSyncService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);
  private contactService = inject(ContactService);
  private keypadService = inject(KeypadService);
  private changeDetectorRef = inject<ChangeDetectorRef>(ChangeDetectorRef);
  private readonly storageService = inject(LocalStorageService);

  shoutOut = signal<string | undefined>(undefined);
  contact = signal<Contact | undefined>(undefined);
  selectedTabIndex = signal(0);
  numPad = signal<boolean>(false);
  multiplierLabel = signal<string>("");

  private observer?: ResizeObserver;

  PosLayout = PosLayout;
  ticket: Item[] = [];
  screenHeight = 0;
  screenWidth = 0;
  private orderId: string | null = null;
  currentLayout: PosLayout = PosLayout.GRID;

  _posLayouts: unknown | null = this.storageService.get<unknown>("posLayouts");

  _posNumPad: unknown | null = this.storageService.get<unknown>("posNumPad");

  @ViewChild(CommandsComponent, { static: true }) cmdComp!: CommandsComponent;
  @ViewChild(ProductGridComponent) productGrid:
    ProductGridComponent | undefined;
  @ViewChild(ProductListComponent) productList:
    ProductListComponent | undefined;
  remarkMode = false;
  allowAssignShoutOut = false;
  isBarcode = false;
  sticky = false;
  private subscriptions = new Subscription();
  private requiresContact = false;
  private closing = false;
  private dialogRef: MatDialogRef<ContactDialogComponent, unknown> | undefined;

  constructor() {
    effect(() => {
      const value = this.shoutOut();
      this.posService.shoutOut = value;
    });
    effect(() => {
      const value = this.contact();
      if (value) {
        this.posService.contactOid = value.oid == null ? value.id : value.oid;
      } else {
        this.posService.contactOid = null;
      }
    });
  }

  ngOnInit() {
    this.subscriptions.add(
      this.posService.currentTicket.subscribe((data) => {
        this.ticket = data;
      }),
    );
    this.onResize();
    this.msgService.init();

    this.subscriptions.add(
      combineLatest({
        order: this.posService.currentOrder,
        workspace: this.workspaceService.currentWorkspace,
      }).subscribe({
        next: ({ order, workspace }) => {
          if (workspace) {
            this.requiresContact = hasFlag(
              workspace,
              WorkspaceFlag.orderRequiresContact,
            );
            this.allowAssignShoutOut = hasFlag(
              workspace,
              WorkspaceFlag.assignShoutOut,
            );
          }
          if (order && !this.orderId) {
            this.msgService.publishStartEditOrder(order.id!);
            this.orderId = order.id;
            this.shoutOut.set(order.shoutout);
            if (order.contactOid) {
              this.contactService.getContact(order.contactOid).subscribe({
                next: (contactResp) => {
                  this.contact.set(contactResp);
                  this.posService.contactOid =
                    contactResp.oid == null ? contactResp.id : contactResp.oid;
                  this.assignContact(false);
                },
              });
            } else {
              this.contact.set(undefined);
              this.assignContact(false);
            }
          } else {
            this.contact.set(undefined);
            this.shoutOut.set(undefined);
            this.assignContact(false);
          }
        },
      }),
    );

    if (this.workspaceService.getPosLayout() === PosLayout.BOTH) {
      const layout = this.posLayouts[this.authService.getCurrentUsername()!];
      if (layout) {
        this.currentLayout = layout;
      }
    } else {
      this.currentLayout = this.workspaceService.getPosLayout();
    }

    this.numPad.set(this.posNumPad[this.authService.getCurrentUsername()!]);
    this.subscriptions.add(
      this.barcodeScannerService.barcode.pipe(skip(1)).subscribe({
        next: (barcode) => {
          if (barcode) {
            this.onBarcode(barcode);
          }
        },
      }),
    );
    this.subscriptions.add(
      this.partListService.detectedPartList.subscribe({
        next: (partList) => {
          if (partList) {
            this.onPartList(partList);
          }
        },
      }),
    );
    this.posSyncService.afterProductSelected.subscribe({
      next: () => {
        this.afterSelection();
      },
    });
  }

  ngAfterViewInit(): void {
    this.observer = new ResizeObserver(([entry]) => {
      const spaceEvalable = this.screenHeight - 68 - 6;
      const spaceFree = spaceEvalable - entry.contentRect.height;

      if (spaceFree < 50) {
        this.commandsComponent().sticky.set(true);
        this.stickyTriggerDiv().nativeElement.style.marginBottom = "100px";
      } else {
        this.commandsComponent().sticky.set(false);
        this.stickyTriggerDiv().nativeElement.style.marginBottom = "unset";
      }
    });
    this.observer.observe(this.stickyTriggerDiv().nativeElement);
  }

  assignContact(update: boolean) {
    if (
      update ||
      (!this.closing &&
        (this.requiresContact || this.allowAssignShoutOut) &&
        this.contact() == null &&
        this.shoutOut() === undefined)
    ) {
      this.keypadService.deactivate();
      this.dialogRef = this.dialog.open(ContactDialogComponent, {
        disableClose: true,
        data: {
          contact: this.requiresContact,
          shoutOut: this.allowAssignShoutOut,
        },
      });
      this.dialogRef.afterClosed().subscribe({
        next: (contactOrShoutOut: unknown) => {
          this.keypadService.activate();
          if (contactOrShoutOut) {
            if (
              typeof contactOrShoutOut === "object" &&
              "id" in contactOrShoutOut
            ) {
              this.contact.set(contactOrShoutOut as Contact);
              this.shoutOut.set(undefined);
            } else {
              this.contact.set(undefined);
              this.shoutOut.set(contactOrShoutOut as string);
            }
          } else {
            if (!this.allowAssignShoutOut) {
              this.router.navigate(["orders"]);
            } else {
              this.contact.set(undefined);
              this.shoutOut.set(undefined);
            }
          }
        },
      });
    }
  }

  ngAfterContentChecked() {
    this.changeDetectorRef.detectChanges();
  }

  onPartList(partList: Product) {
    const msg = "Paquete: " + partList.sku + "-" + partList.description;
    this.snackBar.open(msg, "", {
      duration: 1500,
      horizontalPosition: "center",
      verticalPosition: "top",
    });
  }

  onBarcode(barcode: string) {
    console.log("READ: " + barcode);
    // prevent any other clicks until we are done
    this.isBarcode = true;
    this.snackBar.open(barcode, "", {
      duration: 800,
      horizontalPosition: "center",
      verticalPosition: "top",
    });
    this.productService.getProductsByBarcode(barcode).subscribe({
      next: (products) => {
        this.isBarcode = false;
        if (products) {
          if (products.length == 1) {
            if (this.productGrid) {
              this.productGrid.select(products[0]);
            } else if (this.productList) {
              this.productList.isBarcode = false;
              this.productList.select(products[0]);
            }
            this.afterSelection();
          } else if (products.length > 1) {
            console.log("NOT YET");
          }
        }
      },
      error: (_) => {
        this.isBarcode = false;
      },
    });
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
    if (this.orderId) {
      this.msgService.publishFinishEditOrder(this.orderId);
      this.posService.reset();
    }
    if (this.dialogRef) {
      this.dialogRef.close("OnDestroy");
    }
    this.observer?.disconnect();
  }

  @HostListener("window:resize", ["$event"])
  onResize(_event?: UIEvent) {
    this.screenHeight = window.innerHeight;
    this.screenWidth = window.innerWidth;
  }

  switchLayout() {
    if (this.currentLayout === PosLayout.GRID) {
      this.currentLayout = PosLayout.LIST;
    } else {
      this.currentLayout = PosLayout.GRID;
    }
    this.storeCurrentLayout();
  }

  private storeCurrentLayout() {
    const layouts = this.posLayouts;
    layouts[this.authService.getCurrentUsername()!] = this.currentLayout;
    this.storageService.set("posLayouts", layouts);
  }

  setMultiplier(_number: string) {
    if (this.isBarcode) {
      // if a barcode was recieved do not except an additional mulitplier
      return;
    }
    switch (_number) {
      case "clear":
        this.multiplierLabel.set("");
        break;
      default:
        this.multiplierLabel.update((current) => "" + current + _number);
        break;
    }
    this.posService.setMultiplier(Number(this.multiplierLabel()));
  }

  afterSelection() {
    this.resetMultiplier();
    if (this.remarkMode) {
      this.toggleRemarkMode();
    }
  }

  resetMultiplier() {
    this.posService.setMultiplier(Number(0));
    this.multiplierLabel.set("");
  }

  toggleNumPad() {
    this.numPad.update((current) => !current);
    this.storePosNumPadToggle();
    // on closing
    if (!this.numPad()) {
      this.resetMultiplier();
    }
  }

  private storePosNumPadToggle() {
    const posNumPadObj = this.posNumPad;
    posNumPadObj[this.authService.getCurrentUsername()!] = this.numPad();
    this.storageService.set("posNumPad", posNumPadObj);
  }

  openCatSelect() {
    const ref = this.dialog.open(CategorySelectComponent, {});
    ref.afterClosed().subscribe({
      next: (index) => {
        if (this.productGrid) {
          this.selectedTabIndex.set(index);
        }
      },
    });
  }

  toggleRemarkMode() {
    this.remarkMode = !this.remarkMode;
  }

  get posLayouts(): any {
    return this._posLayouts == null ? {} : this._posLayouts;
  }

  get posNumPad(): any {
    return this._posNumPad == null ? {} : this._posNumPad;
  }
}
