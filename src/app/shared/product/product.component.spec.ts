import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA } from "@angular/material/dialog";
import {
  Category,
  ConfigService,
  Currency,
  ImageService,
  InventoryEntry,
  InventoryService,
  PosService,
  Product,
  ProductRelation,
  ProductRelationType,
  ProductService,
  ProductStatus,
  ProductType,
  UtilsService,
  WorkspaceService,
} from "@efaps/pos-library";
import { provideTranslateService } from "@ngx-translate/core";
import { BehaviorSubject, Observable, of, Subject } from "rxjs";
import { describe, expect, it, Mock, vi } from "vitest";

import { ProductComponent } from "./product.component";

interface SetupOptions {
  product?: Product;
  related?: Product[];
  categories?: Category[];
  showInventory?: boolean;
  inventory?: InventoryEntry[];
  currency?: Currency;
  productResponse?: Observable<Product>;
}

function productWith(overrides: Partial<Product> = {}): Product {
  return {
    oid: "PROD-1",
    sku: "SKU-001",
    type: ProductType.STANDART,
    description: "Coffee",
    imageOid: "IMG-1",
    netPrice: 10,
    crossPrice: 11.8,
    currency: Currency.PEN,
    categories: [],
    taxes: [],
    relations: [],
    indicationSets: [],
    barcodes: [],
    bomGroupConfigs: [],
    configurationBOMs: [],
    status: ProductStatus.ACTIVE,
    ...overrides,
  } as Product;
}

function relationWith(overrides: Partial<ProductRelation>): ProductRelation {
  return {
    type: ProductRelationType.BATCH,
    label: null,
    productOid: "REL-1",
    quantity: 1,
    ...overrides,
  } as unknown as ProductRelation;
}

describe("ProductComponent", () => {
  let component: ProductComponent;
  let fixture: ComponentFixture<ProductComponent>;
  let productService: { getProduct: Mock; getCategory: Mock };
  let inventoryService: { getInventory4Product: Mock };
  let workspaceService: { showInventory: Mock };
  let currency$: BehaviorSubject<Currency>;

  function setup(options: SetupOptions = {}) {
    const product = options.product ?? productWith();
    const related = new Map(
      (options.related ?? []).map((rel) => [rel.oid, rel]),
    );
    const categories = new Map(
      (options.categories ?? []).map((cat) => [cat.oid, cat]),
    );
    productService = {
      getProduct: vi.fn((oid: string) =>
        oid === product.oid
          ? (options.productResponse ?? of(product))
          : of(related.get(oid)),
      ),
      getCategory: vi.fn((oid: string) => of(categories.get(oid))),
    };
    inventoryService = {
      getInventory4Product: vi.fn(() => of(options.inventory ?? [])),
    };
    workspaceService = {
      showInventory: vi.fn(() => options.showInventory ?? false),
    };
    currency$ = new BehaviorSubject<Currency>(options.currency ?? Currency.PEN);

    TestBed.configureTestingModule({
      imports: [ProductComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService(),
        { provide: ProductService, useValue: productService },
        { provide: InventoryService, useValue: inventoryService },
        { provide: WorkspaceService, useValue: workspaceService },
        {
          provide: PosService,
          useValue: { currentCurrency: currency$.asObservable() },
        },
        {
          provide: UtilsService,
          useValue: {
            getCurrencySymbol: (iso: string) => `${iso} `,
            toString: (value: number) => value.toFixed(2),
          },
        },
        { provide: ImageService, useValue: { loadImage: () => of(undefined) } },
        { provide: ConfigService, useValue: {} },
        { provide: MAT_DIALOG_DATA, useValue: { oid: product.oid } },
      ],
    });
    fixture = TestBed.createComponent(ProductComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? "";
  }

  function listTexts(): string[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        "mat-list-item [matLine]",
      ),
    ).map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? "");
  }

  it("should create", () => {
    setup();
    expect(component).toBeTruthy();
  });

  describe("loading", () => {
    it("should show a spinner and no title until the product is loaded", () => {
      const response = new Subject<Product>();
      setup({ productResponse: response });
      const element = fixture.nativeElement as HTMLElement;

      expect(component.loading()).toBe(true);
      expect(element.querySelector("mat-spinner")).not.toBeNull();
      expect(element.querySelector("h2")).toBeNull();

      response.next(productWith());
      fixture.detectChanges();

      expect(component.loading()).toBe(false);
      expect(element.querySelector("mat-spinner")).toBeNull();
      expect(element.querySelector("h2")?.textContent).toContain(
        "SKU-001 - Coffee",
      );
    });
  });

  describe("product details", () => {
    it("should load the product by the oid from the dialog data", () => {
      setup();
      expect(productService.getProduct).toHaveBeenCalledWith("PROD-1");
      expect(component.product().sku).toBe("SKU-001");
    });

    it("should render sku, description and prices in the current currency", () => {
      setup();
      expect(text()).toContain("Codigo:SKU-001");
      expect(text()).toContain("Descripcion:Coffee");
      expect(text()).toContain("Precio Neto: PEN 10.00");
      expect(text()).toContain("Precio Bruto:PEN 11.80");
      expect(text()).toContain("PRODUCTSTATUS.ACTIVE");
    });

    it("should follow currency changes from the pos service", () => {
      setup({ currency: Currency.USD });
      expect(component.currentCurrency()).toBe(Currency.USD);
      expect(text()).toContain("USD 10.00");

      currency$.next(Currency.PEN);
      fixture.detectChanges();

      expect(component.currentCurrency()).toBe(Currency.PEN);
      expect(text()).toContain("PEN 10.00");
    });

    it("should render barcodes only if the product has some", () => {
      setup();
      expect(text()).not.toContain("Codigo de Barras:");
    });

    it("should render the barcodes", () => {
      setup({
        product: productWith({
          barcodes: [{ type: "EAN13", code: "7750000000001" }],
        }),
      });
      expect(text()).toContain("Codigo de Barras:");
      expect(listTexts()).toContain("EAN13 - 7750000000001");
    });
  });

  describe("categories", () => {
    it("should resolve the category names", () => {
      setup({
        product: productWith({
          categories: [
            { categoryOid: "CAT-1", weight: 1 },
            { categoryOid: "CAT-2", weight: 2 },
          ],
        }),
        categories: [
          { oid: "CAT-1", name: "Drinks" },
          { oid: "CAT-2", name: "Hot" },
        ],
      });
      expect(productService.getCategory).toHaveBeenCalledWith("CAT-1");
      expect(productService.getCategory).toHaveBeenCalledWith("CAT-2");
      expect(component.categories()).toEqual(["Drinks", "Hot"]);
      expect(listTexts()).toEqual(["Drinks", "Hot"]);
    });
  });

  describe("relations", () => {
    it("should not render the related section without relations", () => {
      setup();
      expect(component.relations()).toEqual([]);
      expect(text()).not.toContain("Relacionados:");
    });

    it("should label a BATCH relation to a batch product as Lote", () => {
      const batch = productWith({
        oid: "REL-1",
        sku: "LOT-1",
        description: "Lot 1",
        type: ProductType.BATCH,
      });
      setup({
        product: productWith({ relations: [relationWith({})] }),
        related: [batch],
      });
      expect(component.relations()).toEqual([
        { label: "Lote", product: batch },
      ]);
      expect(text()).toContain("Relacionados:");
      expect(listTexts()).toContain("Lote: LOT-1 Lot 1");
    });

    it("should label a BATCH relation to a non batch product as Base", () => {
      const base = productWith({ oid: "REL-1", sku: "BASE-1" });
      setup({
        product: productWith({ relations: [relationWith({})] }),
        related: [base],
      });
      expect(component.relations()).toEqual([{ label: "Base", product: base }]);
    });

    it("should use an empty label for other relation types without label", () => {
      const alt = productWith({ oid: "REL-1" });
      setup({
        product: productWith({
          relations: [relationWith({ type: ProductRelationType.ALTERNATIVE })],
        }),
        related: [alt],
      });
      expect(component.relations()).toEqual([{ label: "", product: alt }]);
    });

    it("should use the label of the relation if given", () => {
      const batch = productWith({ oid: "REL-1", type: ProductType.BATCH });
      const other = productWith({ oid: "REL-2", sku: "OTHER-2" });
      setup({
        product: productWith({
          relations: [
            relationWith({ label: "Lote especial" }),
            relationWith({
              type: ProductRelationType.OTHER,
              label: "Accessory",
              productOid: "REL-2",
            }),
          ],
        }),
        related: [batch, other],
      });
      expect(component.relations().map((rel) => rel.label)).toEqual([
        "Lote especial",
        "Accessory",
      ]);
      expect(listTexts()).toContain("Accessory: OTHER-2 Coffee");
    });
  });

  describe("inventory", () => {
    const inventory: InventoryEntry[] = [
      {
        id: "1",
        oid: "INV-1",
        quantity: 5,
        warehouse: { oid: "WH-1", name: "Main" },
        product: productWith(),
      },
    ];

    it("should load and render the inventory for stockable products", () => {
      setup({ showInventory: true, inventory });
      expect(component.isStockable()).toBe(true);
      expect(inventoryService.getInventory4Product).toHaveBeenCalledWith(
        "PROD-1",
      );
      expect(component.inventory()).toEqual(inventory);
      expect(text()).toContain("Stock:");
      expect(listTexts()).toContain("Main: 5");
    });

    it("should not load the inventory if the workspace does not show it", () => {
      setup({ showInventory: false, inventory });
      expect(inventoryService.getInventory4Product).not.toHaveBeenCalled();
      expect(text()).not.toContain("Stock:");
    });

    it("should not load the inventory for products that are not stockable", () => {
      setup({
        showInventory: true,
        inventory,
        product: productWith({ type: ProductType.SERVICE }),
      });
      expect(component.isStockable()).toBe(false);
      expect(inventoryService.getInventory4Product).not.toHaveBeenCalled();
      expect(text()).not.toContain("Stock:");
    });
  });
});
