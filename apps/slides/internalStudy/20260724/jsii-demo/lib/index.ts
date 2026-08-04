export interface GreeterProps {
  /**
   * 挨拶する相手の名前
   */
  readonly greetee: string;
}

/**
 * TypeScript で1回書けば、jsii 経由で Python などから使えるクラス。
 */
export class Greeter {
  private readonly greetee: string;

  public constructor(props: GreeterProps) {
    this.greetee = props.greetee;
  }

  /**
   * 挨拶文を返す。
   */
  public greet(): string {
    return `Hello, ${this.greetee}!`;
  }
}
