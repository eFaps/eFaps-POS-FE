import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { describe, expect, it, Mock, vi } from "vitest";

import { NoteDialogComponent } from "./note-dialog.component";

describe("NoteDialogComponent", () => {
  let component: NoteDialogComponent;
  let fixture: ComponentFixture<NoteDialogComponent>;
  let dialogRef: { close: Mock };

  async function setup(data: string | null = null) {
    dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [NoteDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    fixture = TestBed.createComponent(NoteDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function textarea(): HTMLTextAreaElement {
    return (fixture.nativeElement as HTMLElement).querySelector("textarea")!;
  }

  function okButton(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector("button")!;
  }

  it("should create", async () => {
    await setup();
    expect(component).toBeTruthy();
  });

  it("should start empty without data", async () => {
    await setup();
    expect(component.noteCtrl.value).toBeNull();
    expect(textarea().value).toBe("");
  });

  it("should be prefilled with the note from the data", async () => {
    await setup("No onions");
    expect(component.noteCtrl.value).toBe("No onions");
    expect(textarea().value).toBe("No onions");
  });

  it("should close with the typed note", async () => {
    await setup();
    textarea().value = "Extra hot";
    textarea().dispatchEvent(new Event("input"));
    okButton().click();
    expect(component.noteCtrl.value).toBe("Extra hot");
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith("Extra hot");
  });

  it("should close with the prefilled note", async () => {
    await setup("No onions");
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith("No onions");
  });

  it("should close with null if the note was cleared", async () => {
    await setup("No onions");
    textarea().value = "";
    textarea().dispatchEvent(new Event("input"));
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("should close with null without note", async () => {
    await setup();
    okButton().click();
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(null);
  });
});
