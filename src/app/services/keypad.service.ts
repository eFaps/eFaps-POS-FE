import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";

@Injectable({
  providedIn: "root",
})
export class KeypadService {

  regex = new RegExp("\\d");
  private currentSource = new BehaviorSubject<string>("");
  currentKey = this.currentSource.asObservable();
  deactivated = false;

  handleKeyboardEvent(event: KeyboardEvent, allowedKeys: string[]) {
    console.log(event)
    if (this.deactivated) {
      return;
    }
    if (
      (allowedKeys.includes(event.key) || this.regex.test(event.key))
    ) {
      this.currentSource.next(event.key);
    }
  }

  deactivate() {
    this.deactivated = true;
  }
  activate() {
    this.deactivated = false;
  }
}
