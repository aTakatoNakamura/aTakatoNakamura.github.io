"""TypeScript で書いた Greeter を Python から呼ぶ例。

裏では jsii ランタイムが Node.js を起動し、
本物（TypeScript/JS）の Greeter.greet() を実行して結果を返している。
"""

from hello_jsii import Greeter

greeter = Greeter(greetee="Python")
print(greeter.greet())  # => Hello, Python!
