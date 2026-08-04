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
  /**
   * Greets the designated person.
   *
   * @param name the person to greet.
   *
   * @returns a greeting.
   */
  public greet(name: string) {
    return `Hello, ${name}!`;
  }
}
