import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Employee, EmployeeService } from "@efaps/pos-library";
import { of } from "rxjs";
import { describe, expect, it, Mock, vi } from "vitest";

import {
  EmployeeDialogComponent,
  EmployeeDialogData,
} from "./employee-dialog.component";

const employees: Employee[] = [
  { oid: "EMP-1", firstName: "Ana", surName: "Lopez" },
  { oid: "EMP-2", firstName: "Juan", surName: "Perez" },
];

describe("EmployeeDialogComponent", () => {
  let component: EmployeeDialogComponent;
  let fixture: ComponentFixture<EmployeeDialogComponent>;
  let employeeService: { getEmployees: Mock };
  let dialogRef: { close: Mock };

  async function setup(data: EmployeeDialogData = { titel: "Vendedor" }) {
    employeeService = { getEmployees: vi.fn(() => of(employees)) };
    dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [EmployeeDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: EmployeeService, useValue: employeeService },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(EmployeeDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function selectedText(): string {
    return (
      element().querySelector(".mat-mdc-select-value")?.textContent?.trim() ??
      ""
    );
  }

  function okButton(): HTMLButtonElement {
    return element().querySelector("mat-dialog-actions button")!;
  }

  async function openOptions(): Promise<HTMLElement[]> {
    element().querySelector<HTMLElement>(".mat-mdc-select-trigger")!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    return Array.from(document.querySelectorAll<HTMLElement>("mat-option"));
  }

  async function chooseOption(label: string) {
    const options = await openOptions();
    options.find((option) => option.textContent?.trim() === label)!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it("should create", async () => {
    await setup();
    expect(component).toBeTruthy();
  });

  it("should render the title from the data", async () => {
    await setup({ titel: "Seleccionar vendedor" });
    expect(component.title).toBe("Seleccionar vendedor");
    expect(element().querySelector("h1")?.textContent?.trim()).toBe(
      "Seleccionar vendedor",
    );
  });

  it("should load the employees", async () => {
    await setup();
    expect(employeeService.getEmployees).toHaveBeenCalledOnce();
    expect(component.employees()).toEqual(employees);
  });

  it("should offer the employees and an empty option", async () => {
    await setup();
    const options = await openOptions();
    expect(options.map((option) => option.textContent?.trim())).toEqual([
      "",
      "Ana Lopez",
      "Juan Perez",
    ]);
  });

  it("should have no selection without employee in the data", async () => {
    await setup();
    expect(component.employeeCtrl.value).toBeNull();
    expect(selectedText()).toBe("");
  });

  it("should preselect the employee from the data by oid", async () => {
    const employee: Employee = {
      oid: "EMP-2",
      firstName: "Juan",
      surName: "Perez",
    };
    await setup({ titel: "Vendedor", employee });
    expect(component.employeeCtrl.value).toBe(employee);
    // mat-select resolves the initial selection asynchronously
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(selectedText()).toBe("Juan Perez");
    });
  });

  it("should close with the preselected employee", async () => {
    const employee = { ...employees[0] };
    await setup({ titel: "Vendedor", employee });
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(employee);
  });

  it("should close with the chosen employee", async () => {
    await setup();
    await chooseOption("Ana Lopez");
    expect(selectedText()).toBe("Ana Lopez");
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(employees[0]);
  });

  it("should close with null without selection", async () => {
    await setup();
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("should close with null if the empty option was chosen", async () => {
    await setup({ titel: "Vendedor", employee: { ...employees[0] } });
    await chooseOption("");
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("should compare employees by oid", async () => {
    await setup();
    expect(component.compareFunction(employees[0], { ...employees[0] })).toBe(
      true,
    );
    expect(component.compareFunction(employees[0], employees[1])).toBe(false);
  });
});
