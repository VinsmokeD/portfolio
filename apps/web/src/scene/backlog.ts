/** Most pictures that may wait for the graphics card at once. */
const AHEAD = 3;

type Card = Pick<
  WebGL2RenderingContext,
  | "fenceSync"
  | "flush"
  | "getSyncParameter"
  | "deleteSync"
  | "SYNC_GPU_COMMANDS_COMPLETE"
  | "SYNC_STATUS"
  | "UNSIGNALED"
>;

/**
 * Counts the pictures that the graphics card has not finished. A browser may go on taking new ones. Then the world
 * answers the visitor late, and the tuner measures how fast pictures are sent, not how fast they are drawn.
 */
export class Backlog {
  private readonly card: Card;
  private readonly marks: WebGLSync[] = [];

  constructor(card: Card) {
    this.card = card;
  }

  /** One more picture is on its way. */
  add() {
    const { card } = this;
    const mark = card.fenceSync(card.SYNC_GPU_COMMANDS_COMPLETE, 0);
    // Without this the mark may never reach the card.
    card.flush();
    if (mark) this.marks.push(mark);
  }

  /** The card has enough to do. */
  get full(): boolean {
    return this.size >= AHEAD;
  }

  /** Pictures that the card still has to finish. */
  get size(): number {
    const { card, marks } = this;
    let [oldest] = marks;
    // A card that is lost answers null, so nothing waits for it.
    while (oldest && card.getSyncParameter(oldest, card.SYNC_STATUS) !== card.UNSIGNALED) {
      card.deleteSync(oldest);
      marks.shift();
      [oldest] = marks;
    }
    return marks.length;
  }
}
