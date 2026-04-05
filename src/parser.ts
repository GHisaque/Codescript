import { Token } from "./lexer"

export interface ASTNode {
  type: string
  value?: string | number | boolean | null
  children?: ASTNode[]
  meta?: Record<string, any>
  object?: ASTNode
  callee?: ASTNode
  property?: string
}

export class Parser {
  private tokens: Token[]
  private i = 0

  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  private peek(): Token | null {
    return this.tokens[this.i] ?? null
  }

  private peekAhead(n: number = 0): Token | null {
    return this.tokens[this.i + n] ?? null
  }

  private consume(): Token | null {
    return this.tokens[this.i++] ?? null
  }

  private expect(type: string, value?: string): Token {
  const token = this.consume()
  if (!token || token.type !== type || (value !== undefined && token.value !== value)) {
    throw new Error(
      `Expected ${type}${value ? ` '${value}'` : ""} but got ${token?.type ?? "nothing"}${token?.value ? ` '${token.value}'` : ""} at ${token?.line ?? "?"}:${token?.col ?? "?"}`
    )
  }
  return token
}

  parseProgram(): ASTNode[] {
    const nodes: ASTNode[] = []
    while (this.peek() !== null) {
      const statement = this.parseStatement()
      if (statement) nodes.push(statement)
      else this.consume()
    }
    return nodes
  }

  private parseStatement(): ASTNode | null {
    this.skipNewlines()
    const token = this.peek()
    if (!token) return null

    if (token.type === "braces") {
      if (token.value === "}") return null
      if (token.value === "{") return this.parseBlock()
    }

    if (token.type === "semicolon") {
      this.consume()
      return null
    }

    if (token.type === "declaration") return this.parseDeclaration()
    if (token.type === "condition" && token.value === "if") return this.parseIfStatement()
    if (token.type === "loop") {
      if (token.value === "while") return this.parseWhileStatement()
      if (token.value === "until") return this.parseUntilStatement()
      if (token.value === "for") return this.parseForStatement()
      if (token.value === "forever") return this.parseForeverStatement()
    }
    if (token.type === "function") return this.parseFunctionDeclaration()
    if (token.type === "class") return this.parseClassDeclaration()
    if (token.type === "return") return this.parseReturnStatement()
    if (token.type === "condition" && token.value === "else") {
      this.consume()
      const alternate = this.parseBlock()
      return { type: "else_statement", children: [alternate] }
    }

    const expression = this.parseExpression()
    this.skipTerminator()
    return { type: "expression_statement", children: [expression] }
  }

  private skipNewlines(): void {
    while (this.peek()?.type === "newline") this.consume()
  }

  private skipTerminator(): void {
    while (this.peek()?.type === "semicolon" || this.peek()?.type === "newline") {
      this.consume()
    }
  }

  private parseTypeAnnotation(): string {
    const token = this.peek()
    if (!token) throw new Error("Expected type annotation but got nothing")
    if (token.type === "identifier" || ["string", "number", "bool", "nul"].includes(token.type)) {
      return this.consume()!.value
    }
    throw new Error(`Expected type annotation but got ${token.type}`)
  }

  private consumeOptional(type: string, value?: string): Token | null {
    const token = this.peek()
    if (token && token.type === type && (value === undefined || token.value === value)) {
      return this.consume()
    }
    return null
  }

  private parseDeclaration(): ASTNode {
    this.consume()
    const nameToken = this.expect("identifier")
    let typeAnnotation: string | undefined
    if (this.peek()?.type === "colon") {
      this.consume()
      typeAnnotation = this.parseTypeAnnotation()
    }
    let value: ASTNode | null = null
    if (this.peek()?.type === "operator" && this.peek()?.value === "=") {
      this.consume()
      value = this.parseExpression()
    }
    this.skipTerminator()
    return {
      type: "declaration",
      value: nameToken.value,
      children: value ? [value] : [],
      meta: { typeAnnotation }
    }
  }

  private parseIfStatement(): ASTNode {
    this.consume()
    this.expect("parentheses", "(")
    const test = this.parseExpression()
    this.expect("parentheses", ")")
    const consequent = this.parseBlock()
    let alternate: ASTNode | null = null
    this.skipNewlines()
    if (this.peek()?.type === "condition" && this.peek()?.value === "else") {
      this.consume()
      alternate = this.parseBlock()
    }
    return {
      type: "if_statement",
      children: [test, consequent, ...(alternate ? [alternate] : [])]
    }
  }

  private parseWhileStatement(): ASTNode {
    this.consume()
    this.expect("parentheses", "(")
    const test = this.parseExpression()
    this.expect("parentheses", ")")
    const body = this.parseBlock()
    return { type: "while_statement", children: [test, body] }
  }

  private parseUntilStatement(): ASTNode {
    this.consume()
    this.expect("parentheses", "(")
    const test = this.parseExpression()
    this.expect("parentheses", ")")
    const body = this.parseBlock()
    return { type: "until_statement", children: [test, body] }
  }

  private parseForStatement(): ASTNode {
    this.consume()
    this.expect("parentheses", "(")
    let init: ASTNode
    if (this.peek()?.type === "declaration") {
        this.consume() // eat "var"
        const nameToken = this.expect("identifier")
        this.expect("operator", "=")
        const value = this.parseExpression()
        init = {
            type: "declaration",
            value: nameToken.value,
            children: [value],
            meta: {}
        }
    } else {
        init = this.parseExpression()
    }
    this.expect("semicolon")
    const test = this.parseExpression()
    this.expect("semicolon")
    const update = this.parseExpression()
    this.expect("parentheses", ")")
    const body = this.parseBlock()
    return { type: "for_statement", children: [init, test, update, body] }
}

  private parseForeverStatement(): ASTNode {
    this.consume()
    const body = this.parseBlock()
    return { type: "forever_statement", children: [body] }
  }

  private parseFunctionDeclaration(): ASTNode {
    this.consume()
    const nameToken = this.expect("identifier")
    this.expect("parentheses", "(")
    const params = this.parseParameterList()
    this.expect("parentheses", ")")
    let returnType: string | undefined
    if (this.peek()?.type === "colon") {
      this.consume()
      returnType = this.parseTypeAnnotation()
    }
    const body = this.parseBlock()
    return {
      type: "function_declaration",
      value: nameToken.value,
      children: [params, body],
      meta: { returnType }
    }
  }

  private parseMethodDeclaration(): ASTNode {
    const nameToken = this.expect("identifier")
    this.expect("parentheses", "(")
    const params = this.parseParameterList()
    this.expect("parentheses", ")")
    const body = this.parseBlock()
    return {
      type: "method_declaration",
      value: nameToken.value,
      children: [params, body]
    }
  }

  private parseClassDeclaration(): ASTNode {
    this.consume()
    const nameToken = this.expect("identifier")
    this.skipNewlines()
    this.expect("braces", "{")
    const methods: ASTNode[] = []
    while (true) {
      this.skipNewlines()
      if (!this.peek() || this.peek()?.type === "braces") break
      if (this.peek()?.type === "identifier") {
        methods.push(this.parseMethodDeclaration())
      } else {
        throw new Error("Expected method declaration in class")
      }
    }
    this.expect("braces", "}")
    return {
      type: "class_declaration",
      value: nameToken.value,
      children: methods
    }
  }

  private parseReturnStatement(): ASTNode {
    this.consume()
    const value = this.parseExpression()
    this.skipTerminator()
    return { type: "return_statement", children: [value] }
  }

  private parseBlock(): ASTNode {
    this.skipNewlines()
    this.expect("braces", "{")
    const statements: ASTNode[] = []
    while (true) {
      const token = this.peek()
      if (!token) break
      if (token.type === "braces" && token.value === "}") break
      const statement = this.parseStatement()
      if (statement) statements.push(statement)
    }
    this.expect("braces", "}")
    return { type: "block", children: statements }
  }

  private parseParameterList(): ASTNode {
    const params: ASTNode[] = []
    while (this.peek() && this.peek()?.type !== "parentheses") {
      const name = this.expect("identifier")
      let typeAnnotation: string | undefined
      if (this.peek()?.type === "colon") {
        this.consume()
        typeAnnotation = this.parseTypeAnnotation()
      }
      params.push({ type: "parameter", value: name.value, meta: { typeAnnotation } })
      if (this.peek()?.type === "comma") this.consume()
    }
    return { type: "parameter_list", children: params }
  }

  private parseExpression(): ASTNode {
    let node = this.parsePrimary()
    if (this.peek()?.type === "operator" && this.peek()?.value === "=") {
      const operator = this.consume()!
      const right = this.parseExpression()
      return {
        type: "binary_expression",
        value: operator.value,
        children: [node, right]
      }
    }
    while (
      this.peek() &&
      this.peek()?.type !== "newline" &&
      (this.peek()?.type === "operator" || this.peek()?.type === "arithmetic")
    ) {
      const operator = this.consume()!
      const right = this.parsePrimary()
      node = {
        type: "binary_expression",
        value: operator.value,
        children: [node, right]
      }
    }
    return node
  }

  private parsePrimary(): ASTNode {
    const token = this.consume()
    if (!token) throw new Error("Unexpected end of input")
    if (token.type === "number") return { type: "number", value: Number(token.value) }
    if (token.type === "string") return { type: "string", value: token.value }
    if (token.type === "bool") return { type: "bool", value: token.value === "true" }
    if (token.type === "nul") return { type: "nul", value: null }

    if (token.type === "identifier") {
      let node: ASTNode = { type: "identifier", value: token.value }

      // handle postfix ++ and --
      if (this.peek()?.type === "operator" &&
        (this.peek()?.value === "++" || this.peek()?.value === "--")) {
        const op = this.consume()!
        return { type: "postfix_expression", value: op.value, children: [node] }
      }

      while (this.peek()?.type === "dot") {
        this.consume()
        const propToken = this.expect("identifier")
        node = { type: "member_expression", object: node, property: propToken.value }
      }
      if (this.peek()?.type === "parentheses" && this.peek()?.value === "(") {
        this.consume()
        const args: ASTNode[] = []
        while (this.peek() && !(this.peek()?.type === "parentheses" && this.peek()?.value === ")")) {
          args.push(this.parseExpression())
          if (this.peek()?.type === "comma") this.consume()
        }
        this.expect("parentheses", ")")
        return { type: "call_expression", callee: node, children: args }
      }
      return node
    }

    if (token.type === "parentheses" && token.value === "(") {
      const expression = this.parseExpression()
      this.expect("parentheses", ")")
      return expression
    }

    throw new Error(`Unexpected token in expression: ${token.type} '${token.value}'`)
  }
}