# Things Cypress can't do on its own

Put these helpers in the suite's support folder, unless the project already has its own.

## Find a form control by its label

Cypress has no built-in command for finding an element by its label. This custom query finds one only when the label really points at it, through `for`, by nesting it, or through `aria-labelledby`, so a test can't pass on a label a screen reader can't connect to its element. Because it's a query, Cypress retries it until the element appears. Import its file from the suite's support file, e.g. `cypress/support/e2e.ts`.

```ts
// HTML's labelable elements (https://html.spec.whatwg.org/multipage/forms.html#category-label),
// plus hidden inputs, so a test can still find one by its label.
const labelableSelector =
  "button, input, meter, output, progress, select, textarea";

// Cypress's Chainable type can only gain commands through interface merging.
declare global {
  namespace Cypress {
    interface Chainable {
      elementLabeled(
        text: string,
        options?: Partial<Loggable & Timeoutable>,
      ): Chainable<JQuery<HTMLElement>>;
    }

    interface EnqueuedCommandAttributes {
      timeout?: number;
    }
  }
}

function labelText(label: HTMLElement): string {
  // A required field's label ends in an asterisk that isn't part of its name.
  return (label.textContent ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*\*$/, "");
}

Cypress.Commands.addQuery(
  "elementLabeled",
  function elementLabeled(text: string, options = {}) {
    this.set("timeout", options.timeout);

    return (subject: unknown) => {
      const $labels = Cypress.dom.isJquery(subject)
        ? subject.find("label")
        : cy.$$("label");
      const $label = $labels
        .filter((_, label) => labelText(label) === text)
        .first();
      const id = $label.attr("for");
      const labelId = $label.attr("id");
      // A looser match would let a test pass on a label a screen reader can't connect to its element.
      const $labeled =
        id === undefined
          ? $label.find(labelableSelector).first()
          : cy.$$(`[id="${CSS.escape(id)}"]`);
      // HTML only lets a <label> name form controls, so anything else, such as a table, points back at it with aria-labelledby.
      return $labeled.length > 0 || labelId === undefined
        ? $labeled
        : cy.$$(`[aria-labelledby~="${CSS.escape(labelId)}"]`).first();
    };
  },
);

export {};
```

## Follow a link into a new tab

Cypress can't follow a page into a new tab. When the app opens one with `window.open`, stub it, do the click, and visit the URL it was called with in the same tab:

```ts
function visitNewTabOpenedBy(open: () => void) {
  cy.window().then((win) => {
    cy.stub(win, "open").as("newTab");
  });
  open();
  cy.get<sinon.SinonStub>("@newTab")
    .should("have.been.calledOnce")
    .then((newTab) => {
      cy.visit(String(newTab.firstCall.args[0]));
    });
}
```

```ts
visitNewTabOpenedBy(() => {
  cy.contains("button", "Preview").click();
});
```

## Hover

Cypress can't trigger CSS `:hover`. For a control that only `:hover` reveals, use `realHover()` from the [`cypress-real-events`](https://github.com/dmtrKovalenko/cypress-real-events) plugin.

## Drag and drop

Drag-and-drop libraries such as dnd-kit listen for pointer events, start a drag only after the pointer moves a few pixels with the button held, and pick the drop target when they re-render after each move. A single `.trigger()` doesn't satisfy that. This helper presses on the source, nudges it, glides to the drop point in steps with an animation frame between each, and releases. It fires a mouse event alongside each pointer event, as a real mouse does, because some apps listen for one and some for the other.

```ts
type Point = { x: number; y: number };

const glideSteps = 20;

function centerOf(box: DOMRect): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function pressAt({ x, y }: Point, buttons: number) {
  return [
    {
      eventConstructor: "PointerEvent",
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      button: 0,
      buttons,
      clientX: x,
      clientY: y,
      scrollBehavior: false,
      log: false,
    },
    {
      eventConstructor: "MouseEvent",
      button: 0,
      buttons,
      clientX: x,
      clientY: y,
      scrollBehavior: false,
      log: false,
    },
  ] as const;
}

function nextFrame() {
  cy.window({ log: false }).then(
    (win) =>
      new Cypress.Promise<void>((resolve) => {
        win.requestAnimationFrame(() => resolve());
      }),
  );
}

function dragAndDrop(
  findSource: () => Cypress.Chainable<JQuery<HTMLElement>>,
  findTarget: () => Cypress.Chainable<JQuery<HTMLElement>>,
  dropPoint: (target: DOMRect) => Point = (box) => ({
    x: box.width / 2,
    y: box.height / 2,
  }),
) {
  findSource().scrollIntoView();
  findTarget().scrollIntoView();
  findSource().then(($source) => {
    findTarget().then(($target) => {
      const from = centerOf($source.get(0).getBoundingClientRect());
      const targetBox = $target.get(0).getBoundingClientRect();
      const offset = dropPoint(targetBox);
      const to = { x: targetBox.x + offset.x, y: targetBox.y + offset.y };
      const path = [{ x: from.x + 10, y: from.y }];
      for (let step = 1; step <= glideSteps; step += 1) {
        path.push({
          x: from.x + 10 + ((to.x - from.x - 10) * step) / glideSteps,
          y: from.y + ((to.y - from.y) * step) / glideSteps,
        });
      }
      path.push(to);

      const [pointerDown, mouseDown] = pressAt(from, 1);
      cy.wrap($source, { log: false })
        .trigger("pointerdown", pointerDown)
        .trigger("mousedown", mouseDown);
      path.forEach((point) => {
        const [pointerMove, mouseMove] = pressAt(point, 1);
        cy.document({ log: false })
          .trigger("pointermove", pointerMove)
          .trigger("mousemove", mouseMove);
        nextFrame();
      });
      nextFrame();
      const [pointerUp, mouseUp] = pressAt(to, 0);
      cy.document({ log: false })
        .trigger("pointerup", pointerUp)
        .trigger("mouseup", mouseUp);
    });
  });
}
```

Pass functions that find the source and the target, so the helper can query them again after scrolling:

```ts
dragAndDrop(
  () => cy.contains('[role="button"]', "Text field"),
  () => cy.get('[role="region"][aria-label="Canvas"]'),
);
```

## Upload a file

Upload by dropping the file, rather than through the file input behind an "Upload" or "Browse" button. Those inputs are usually hidden, so Cypress would need `{ force: true }` to reach them, and the visible button opens a native file picker Cypress can't drive. Drop the file with `selectFile` on the element that takes the drop. Give it a `fileName` of your own when cleanup needs to find it later:

```ts
cy.get("body").selectFile(
  { contents: "cypress/fixtures/example.pdf", fileName },
  { action: "drag-drop" },
);
```

## Read an email the app sent

Point the app's outgoing mail at a local mail catcher such as [MailPit](https://mailpit.axllent.org), and read what arrives through its API from a `cy.task` that polls until a matching message shows up. Reading email doesn't set up or change data, so it's a fair use of `cy.task`. A mail catcher only collects email for a local app, so skip email checks against a deployed one.
