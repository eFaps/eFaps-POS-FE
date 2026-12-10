import {
  Component,
  OnInit,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatTab, MatTabContent, MatTabGroup } from "@angular/material/tabs";
import { InventoryService, Warehouse } from "@efaps/pos-library";

import { InventoryTableComponent } from "../inventory-table/inventory-table.component";

@Component({
  selector: "app-inventory",
  templateUrl: "./inventory.component.html",
  styleUrls: ["./inventory.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTabGroup, MatTab, MatTabContent, InventoryTableComponent],
})
export class InventoryComponent implements OnInit {
  private inventoryService = inject(InventoryService);

  warehouses = signal<Warehouse[]>([]);

  ngOnInit() {
    this.inventoryService.getWarehouses().subscribe((_warehouses) => {
      if (_warehouses) {
        this.warehouses.update((current) => [...current, ..._warehouses]);
      }
    });
  }
}
