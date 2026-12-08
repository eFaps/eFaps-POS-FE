import { NgClass } from "@angular/common";
import {
  Component,
  ElementRef,
  OnInit,
  inject,
  effect,
  signal,
  computed,
} from "@angular/core";
import { MatButton, MatFabButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatSnackBar } from "@angular/material/snack-bar";
import { Router } from "@angular/router";
import {
  AuthService,
  Employee,
  EmployeeRelationType,
  EmployeeService,
  hasFlag,
  InventoryService,
  Item,
  Order,
  PaymentService,
  Permission,
  PosService,
  ProductService,
  UserService,
  Workspace,
  WorkspaceFlag,
  WorkspaceService,
} from "@efaps/pos-library";
import { TranslateDirective, TranslatePipe } from "@ngx-translate/core";

import { OrderDialogComponent } from "../order-dialog/order-dialog.component";
import {
  EmployeeDialogComponent,
  EmployeeDialogData,
} from "@shared/employee-dialog/employee-dialog.component";
import { QuantityDialogComponent } from "@shared/quantity-dialog/quantity-dialog.component";

@Component({
  selector: "app-commands",
  templateUrl: "./commands.component.html",
  styleUrls: ["./commands.component.scss"],
  imports: [
    NgClass,
    MatButton,
    TranslateDirective,
    TranslatePipe,
    MatFabButton,
    MatIcon,
  ],
})
export class CommandsComponent implements OnInit {
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private el = inject(ElementRef);

  private authService = inject(AuthService);
  private posService = inject(PosService);
  private paymentService = inject(PaymentService);
  private workspaceService = inject(WorkspaceService);
  private inventoryService = inject(InventoryService);
  private productService = inject(ProductService);
  private userService = inject(UserService);
  private employeeService = inject(EmployeeService);

  disabled = signal<boolean>(false);
  sticky = signal<boolean>(false);
  assignSeller = signal<boolean>(false);
  registerGuests = signal<boolean>(false);
  seller = signal<Employee | undefined>(undefined);

  currentOrder = computed(() => this.posService.order());
  hasOrder = computed(() => this.posService.order() != undefined);
  guests = computed(() => this.posService.guests());

  showInventory = false;

  constructor() {
    effect(() => {
      const ws = this.workspaceService.current();
      if (ws) {
        this.evalWorkspace(ws);
      }
    });
    effect(() => {
      const seller = this.seller();
      this.posService.removeEmployeeRelationsByType(
        EmployeeRelationType.SELLER,
      );
      if (seller) {
        this.posService.addEmployeeRelation({
          employeeOid: seller.oid,
          type: EmployeeRelationType.SELLER,
        });
      }
    });
    effect(() => {
      const order = this.posService.order();
      if (order) {
        if (order?.employeeRelations) {
          const relations = order.employeeRelations.filter((relation) => {
            return relation.type == EmployeeRelationType.SELLER;
          });
          if (relations.length > 0) {
            this.employeeService
              .getEmployee(relations[0].employeeOid)
              .subscribe({
                next: (employee) => this.seller.set(employee),
              });
          }
        }
      }
    });
  }

  ngOnInit() {
    this.showInventory = this.workspaceService.showInventory();
    this.posService.currentTicket.subscribe((ticket) =>
      this.disabled.set(!(ticket.length > 0 && this.validateTicket(ticket))),
    );
  }

  evalWorkspace(ws: Workspace) {
    this.assignSeller.set(hasFlag(ws, WorkspaceFlag.assignSeller));
    this.registerGuests.set(hasFlag(ws, WorkspaceFlag.registerGuests));
    if (this.assignSeller() && !this.hasOrder()) {
      this.userService.current().subscribe({
        next: (user) => {
          if (user.employeeOid) {
            this.employeeService.getEmployee(user.employeeOid).subscribe({
              next: (employee) => this.seller.set(employee),
            });
          }
        },
      });
    }
  }

  createOrder() {
    this.posService.createOrder().subscribe((_order) => {
      this.onUpdate(_order);
    });
  }

  updateOrder() {
    if (this.hasOrder()) {
      this.posService.updateOrder(this.currentOrder()!).subscribe((_order) => {
        this.onUpdate(_order);
      });
    }
  }

  onUpdate(_order: Order) {
    const order = Object.assign({ type: "ORDER", discount: null }, _order);
    const dialogRef = this.dialog.open(OrderDialogComponent, {
      width: "450px",
      disableClose: true,
      data: { order: order },
    });
    dialogRef.afterClosed().subscribe((_result) => {
      this.posService.reset();
      if (_result) {
        this.paymentService.updateDocument(_result);
        this.router.navigate(["/payment"]);
      } else if (this.workspaceService.showSpots()) {
        this.router.navigate(["/spots"]);
      }
    });
  }

  validateTicket(items: Item[]): boolean {
    if (
      !this.showInventory ||
      this.authService.hasPermission(Permission.ADMIN)
    ) {
      return true;
    }
    this.inventoryService
      .validateStock({
        warehouseOid: this.workspaceService.getWarehouseOid()!,
        entries: items.map((item) => {
          return { productOid: item.product.oid, quantity: item.quantity };
        }),
      })
      .subscribe({
        next: (result) => {
          if (result.stock == true) {
            this.disabled.set(false);
          } else {
            let msg = "No hay Stock:";
            result.entries.forEach((entry) => {
              this.productService.getProduct(entry.productOid).subscribe({
                next: (product) => {
                  msg =
                    msg +
                    " " +
                    product.description +
                    " (" +
                    entry.quantity +
                    ")";
                  this.snackBar.open(msg, "", {
                    duration: 1500,
                    horizontalPosition: "center",
                    verticalPosition: "top",
                  });
                },
              });
            });
          }
        },
      });
    return false;
  }

  assignSellerDialog() {
    const data: EmployeeDialogData = {
      titel: "Assignar Vendedor",
      employee: this.seller(),
    };
    const ref = this.dialog.open(EmployeeDialogComponent, {
      width: "400px",
      data,
    });
    ref.afterClosed().subscribe({
      next: (employee) => {
        if (employee) {
          this.seller.set(employee);
        } else if (employee === null) {
          this.seller.set(undefined);
        }
      },
    });
  }

  registerGuestsDialog() {
    const dialogRef = this.dialog.open(QuantityDialogComponent, {
      data: {
        title: "Registrar comensales",
        label: "Registrar",
        quantity: this.guests() ? this.guests() : undefined,
      },
    });

    dialogRef.afterClosed().subscribe({
      next: (quantity: number) => {
        if (quantity && this.guests() != quantity) {
          this.posService.guests.set(quantity);
        }
      },
    });
  }
}
