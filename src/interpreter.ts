import { ASTNode } from "./parser"

class Environment {
  private values = new Map<string, any>()

  constructor(private parent: Environment | null = null) {}

  define(name: string, value: any): void {
    this.values.set(name, value)
  }

  assign(name: string, value: any): void {
    if (this.values.has(name)) {
      this.values.set(name, value)
      return
    }
    if (this.parent) {
      this.parent.assign(name, value)
      return
    }
    throw new Error(`Undefined identifier '${name}'`)
  }

  lookup(name: string): any {
    if (this.values.has(name)) return this.values.get(name)
    if (this.parent) return this.parent.lookup(name)
    throw new Error(`Undefined identifier '${name}'`)
  }
}

class ReturnSignal {
  constructor(public value: any) {}
}

interface UserFunction {
  kind: "function"
  params: string[]
  body: ASTNode
  env: Environment
}

interface ClassValue {
  kind: "class"
  name: string
  methods: Map<string, UserFunction>
}

interface InstanceValue {
  kind: "instance"
  classValue: ClassValue
  properties: Record<string, any>
}

interface BoundMethod {
  kind: "bound_method"
  fn: UserFunction
  instance: InstanceValue
}

function isUserFunction(value: any): value is UserFunction {
  return value && value.kind === "function"
}

function isClassValue(value: any): value is ClassValue {
  return value && value.kind === "class"
}

function isInstanceValue(value: any): value is InstanceValue {
  return value && value.kind === "instance"
}

function isBoundMethod(value: any): value is BoundMethod {
  return value && value.kind === "bound_method"
}

export class Interpreter {
  private global = new Environment(null)

  constructor() {
    this.global.define("print", (...args: any[]) => {
      const output = args.map((value) => this.formatValue(value)).join(" ")
      console.log(output)
      return null
    })
    this.global.define("clear", () => {
      console.clear()
      return null
    })
    this.global.define("typeof", (value: any) => {
      if (value === null || value === undefined) return "nul"
      if (typeof value === "boolean") return "bool"
      if (typeof value === "number") return "number"
      if (typeof value === "string") return "string"
      if (isInstanceValue(value)) return "instance"
      if (isClassValue(value)) return "class"
      return "unknown"
    })
    this.global.define("sleep", (seconds: number) => {
      const ms = seconds * 1000
      const start = Date.now()
      while (Date.now() - start < ms) {}
      return null
    })
  }

  run(program: ASTNode[]): any {
    try {
      let result: any
      for (const node of program) {
        result = this.execute(node, this.global)
      }
      return result
    } catch (signal) {
      if (signal instanceof ReturnSignal) {
        return signal.value
      }
      throw signal
    }
  }

  private formatValue(value: any): string {
    if (value === null || value === undefined) return "nul"
    if (typeof value === "boolean") return value ? "true" : "false"
    if (isInstanceValue(value)) return `[object ${value.classValue.name}]`
    return String(value)
  }

  private execute(node: ASTNode, env: Environment): any {
    switch (node.type) {
      case "block":
        return this.executeBlock(node.children ?? [], new Environment(env))
      case "declaration":
        return this.executeDeclaration(node, env)
      case "expression_statement":
        return this.evaluate(node.children?.[0]!, env)
      case "if_statement":
        return this.executeIf(node, env)
      case "while_statement":
        return this.executeWhile(node, env)
      case "until_statement":
        return this.executeUntil(node, env)
      case "for_statement":
        return this.executeFor(node, env)
      case "forever_statement":
        return this.executeForever(node, env)
      case "function_declaration":
        return this.executeFunctionDeclaration(node, env)
      case "class_declaration":
        return this.executeClassDeclaration(node, env)
      case "return_statement":
        return this.executeReturn(node, env)
      default:
        return this.evaluate(node, env)
    }
  }

  private executeBlock(statements: ASTNode[], env: Environment): any {
    try {
      for (const statement of statements) {
        const result = this.execute(statement, env)
        if (result instanceof ReturnSignal) {
          throw result
        }
      }
      return undefined
    } catch (signal) {
      if (signal instanceof ReturnSignal) {
        return signal
      }
      throw signal
    }
  }

  private executeDeclaration(node: ASTNode, env: Environment): any {
    const name = node.value as string
    const value = node.children && node.children.length > 0 ? this.evaluate(node.children[0], env) : null
    env.define(name, value)
    return undefined
  }

  private executeIf(node: ASTNode, env: Environment): any {
    const [test, consequent, alternate] = node.children ?? []
    if (this.isTruthy(this.evaluate(test, env))) {
      return this.execute(consequent, env)
    }
    if (alternate) {
      return this.execute(alternate, env)
    }
    return undefined
  }

  private executeWhile(node: ASTNode, env: Environment): any {
    const [test, body] = node.children ?? []
    while (this.isTruthy(this.evaluate(test, env))) {
      const result = this.execute(body, env)
      if (result instanceof ReturnSignal) return result
    }
    return undefined
  }

  private executeUntil(node: ASTNode, env: Environment): any {
    const [test, body] = node.children ?? []
    while (!this.isTruthy(this.evaluate(test, env))) {
      const result = this.execute(body, env)
      if (result instanceof ReturnSignal) return result
    }
    return undefined
  }

  private executeFor(node: ASTNode, env: Environment): any {
    const [init, test, update, body] = node.children ?? []
    const loopEnv = new Environment(env)
    if (init) {
      if (init.type === "declaration") {
        this.executeDeclaration(init, loopEnv)
      } else {
        this.evaluate(init, loopEnv)
      }
    }
    while (this.isTruthy(this.evaluate(test, loopEnv))) {
      const result = this.execute(body, loopEnv)
      if (result instanceof ReturnSignal) return result
      this.evaluate(update, loopEnv)
    }
    return undefined
  }

  private executeForever(node: ASTNode, env: Environment): any {
    const [body] = node.children ?? []
    while (true) {
      const result = this.execute(body, env)
      if (result instanceof ReturnSignal) return result
    }
  }

  private executeFunctionDeclaration(node: ASTNode, env: Environment): any {
    const name = node.value as string
    const params = node.children?.[0].children?.map((param) => param.value as string) ?? []
    const body = node.children?.[1]
    const fn: UserFunction = { kind: "function", params, body: body!, env }
    env.define(name, fn)
    return undefined
  }

  private executeClassDeclaration(node: ASTNode, env: Environment): any {
    const className = node.value as string
    const methods = new Map<string, UserFunction>()
    for (const methodNode of node.children ?? []) {
      const methodName = methodNode.value as string
      const params = methodNode.children?.[0].children?.map((param) => param.value as string) ?? []
      const body = methodNode.children?.[1]
      methods.set(methodName, { kind: "function", params, body: body!, env })
    }
    const classValue: ClassValue = { kind: "class", name: className, methods }
    env.define(className, classValue)
    return undefined
  }

  private executeReturn(node: ASTNode, env: Environment): any {
    const value = this.evaluate(node.children?.[0]!, env)
    throw new ReturnSignal(value)
  }

  private evaluate(node: ASTNode, env: Environment): any {
    switch (node.type) {
      case "number":
      case "string":
      case "bool":
      case "nul":
        return node.value
      case "identifier":
        return env.lookup(node.value as string)
      case "member_expression":
        return this.evaluateMemberExpression(node, env)
      case "call_expression":
        return this.evaluateCallExpression(node, env)
      case "binary_expression":
        return this.evaluateBinaryExpression(node, env)
      case "postfix_expression":
        return this.evaluatePostfixExpression(node, env)
      default:
        return this.execute(node, env)
    }
  }

  private evaluatePostfixExpression(node: ASTNode, env: Environment): any {
    const name = node.children?.[0].value as string
    const current = env.lookup(name)
    const newVal = node.value === "++" ? current + 1 : current - 1
    env.assign(name, newVal)
    return current // postfix returns OLD value
  }

  private evaluateMemberExpression(node: ASTNode, env: Environment): any {
    const object = this.evaluate(node.object!, env)
    const property = node.property as string
    if (isInstanceValue(object)) {
      if (object.properties.hasOwnProperty(property)) {
        return object.properties[property]
      }
      const method = object.classValue.methods.get(property)
      if (method) {
        return { kind: "bound_method", fn: method, instance: object }
      }
      return null
    }
    if (object && typeof object === "object" && property in object) {
      return object[property]
    }
    throw new Error(`Property '${property}' does not exist`)
  }

  private evaluateCallExpression(node: ASTNode, env: Environment): any {
    const callee = this.evaluate(node.callee!, env)
    const args = node.children?.map((child) => this.evaluate(child, env)) ?? []
    if (isUserFunction(callee)) {
      return this.callFunction(callee, args)
    }
    if (isBoundMethod(callee)) {
      return this.callBoundMethod(callee, args)
    }
    if (isClassValue(callee)) {
      return this.instantiateClass(callee, args)
    }
    if (typeof callee === "function") {
      return callee(...args)
    }
    throw new Error("Attempted to call non-function value")
  }

  private callFunction(fn: UserFunction, args: any[]): any {
    const callEnv = new Environment(fn.env)
    fn.params.forEach((param, index) => {
      callEnv.define(param, args[index] ?? null)
    })
    try {
      const result = this.execute(fn.body, callEnv)
      if (result instanceof ReturnSignal) {
        return (result as ReturnSignal).value
      }
      return undefined
    } catch (signal) {
      if (signal instanceof ReturnSignal) {
        return signal.value
      }
      throw signal
    }
  }

  private callBoundMethod(method: BoundMethod, args: any[]): any {
    const callEnv = new Environment(method.fn.env)
    callEnv.define("me", method.instance)
    method.fn.params.forEach((param, index) => {
      callEnv.define(param, args[index] ?? null)
    })
    try {
      const result = this.execute(method.fn.body, callEnv)
      if (result instanceof ReturnSignal) {
        return (result as ReturnSignal).value
      }
      return undefined
    } catch (signal) {
      if (signal instanceof ReturnSignal) {
        return signal.value
      }
      throw signal
    }
  }

  private instantiateClass(classValue: ClassValue, args: any[]): any {
    const instance: InstanceValue = { kind: "instance", classValue, properties: {} }
    if (classValue.methods.has("build")) {
      const constructorMethod = classValue.methods.get("build")!
      this.callBoundMethod({ kind: "bound_method", fn: constructorMethod, instance }, args)
    }
    return instance
  }

  private evaluateBinaryExpression(node: ASTNode, env: Environment): any {
    const leftNode = node.children?.[0]
    const rightNode = node.children?.[1]
    if (!leftNode || !rightNode) throw new Error("Invalid binary expression")
    const operator = node.value as string
    if (operator === "=") {
      const rightValue = this.evaluate(rightNode, env)
      return this.assignTo(leftNode, rightValue, env)
    }
    const leftValue = this.evaluate(leftNode, env)
    const rightValue = this.evaluate(rightNode, env)
    switch (operator) {
      case "+": return leftValue + rightValue
      case "-": return leftValue - rightValue
      case "*": return leftValue * rightValue
      case "/": return leftValue / rightValue
      case "%": return leftValue % rightValue
      case ">": return leftValue > rightValue
      case "<": return leftValue < rightValue
      case ">=": return leftValue >= rightValue
      case "<=": return leftValue <= rightValue
      case "==": return leftValue == rightValue
      case "!=": return leftValue != rightValue
      case "===": return leftValue === rightValue
      case "!==": return leftValue !== rightValue
      default:
        throw new Error(`Unsupported operator '${operator}'`)
    }
  }

  private assignTo(target: ASTNode, value: any, env: Environment): any {
    if (target.type === "identifier") {
      env.assign(target.value as string, value)
      return value
    }
    if (target.type === "member_expression") {
      const object = this.evaluate(target.object!, env)
      const property = target.property as string
      if (isInstanceValue(object)) {
        object.properties[property] = value
        return value
      }
      if (object && typeof object === "object") {
        object[property] = value
        return value
      }
      throw new Error("Cannot assign to non-object member")
    }
    throw new Error("Invalid assignment target")
  }

  private isTruthy(value: any): boolean {
    return value !== false && value !== null && value !== undefined
  }
}

export function createInterpreter(): Interpreter {
  return new Interpreter()
}