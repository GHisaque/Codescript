export interface Token {
  type: string
  value: string
  quote?: string
}

export function tokenize(code: string): Token[] {
  const tokens: Token[] = []
  let i = 0

  while (i < code.length) {
    const char = code[i]

    if (char === "\n") {
      tokens.push({ type: "newline", value: "\n" })
      i++
      continue
    }

    if (/\s/.test(char)) {
      i++
      continue
    }

    if (char === "~") {
      if (code[i + 1] === "[") {
        i += 2
        while (i < code.length && code[i] !== "]") i++
        i++
      } else {
        i++
        while (i < code.length && code[i] !== "\n") i++
      }
      continue
    }

    if (/[0-9]/.test(char)) {
      let value = ""
      let hasDot = false
      while (i < code.length && /[0-9.]/.test(code[i])) {
        if (code[i] === ".") {
          if (hasDot) throw new Error("Can only have one dot in a number")
          hasDot = true
        }
        value += code[i]
        i++
      }
      if (value.endsWith(".")) throw new Error("Invalid number: trailing dot")
      tokens.push({ type: "number", value })
      continue
    }

    if (/[a-zA-Z]/.test(char)) {
      let value = ""
      while (i < code.length && /[a-zA-Z0-9_]/.test(code[i])) {
        value += code[i]
        i++
      }
      let type = "identifier"
      if (value === "var") type = "declaration"
      if (["if", "else"].includes(value)) type = "condition"
      if (value === "func") type = "function"
      if (value === "class") type = "class"
      if (value === "forever") type = "loop"
      if (value === "return") type = "return"
      if (["while", "until", "for"].includes(value)) type = "loop"
      if (value === "true" || value === "false") type = "bool"
      if (["string", "number", "bool", "nul"].includes(value)) type = value
      tokens.push({ type, value })
      continue
    }

    if ((char === "+" && code[i + 1] === "+") || (char === "-" && code[i + 1] === "-")) {
      tokens.push({ type: "operator", value: char + code[i + 1] })
      i += 2
      continue
    }

    if (/[+\-*/%]/.test(char) && code[i + 1] === "=") {
      tokens.push({ type: "operator", value: char + "=" })
      i += 2
      continue
    }

    if (/[+\-*/%]/.test(char)) {
      tokens.push({ type: "arithmetic", value: char })
      i++
      continue
    }

    if (/[()]/.test(char)) {
      tokens.push({ type: "parentheses", value: char })
      i++
      continue
    }

    if (/[[\]]/.test(char)) {
      tokens.push({ type: "brackets", value: char })
      i++
      continue
    }

    if (/[{}]/.test(char)) {
      tokens.push({ type: "braces", value: char })
      i++
      continue
    }

    if (char === ";") {
      tokens.push({ type: "semicolon", value: ";" })
      i++
      continue
    }

    if (char === ".") {
      tokens.push({ type: "dot", value: "." })
      i++
      continue
    }

    if (char === "$") {
      let value = ""
      i++
      while (i < code.length && code[i] !== "\n") {
        value += code[i]
        i++
      }
      tokens.push({ type: "special", value })
      continue
    }

    if (char === "'" || char === '"' || char === "`") {
      const quote = char
      let value = ""
      i++
      const terminator = char
      while (i < code.length && code[i] !== terminator) {
        if (code[i] === "\n" && quote !== "`") throw new Error("Inline strings must not linebreak")
        value += code[i]
        i++
      }
      i++
      tokens.push({ type: "string", value, quote })
      continue
    }

    if (char === ":") {
      tokens.push({ type: "colon", value: ":" })
      i++
      continue
    }

    if (char === ",") {
      tokens.push({ type: "comma", value: "," })
      i++
      continue
    }

    if (/[=!<>]/.test(char)) {
      if ((char === "=" || char === "!") && code[i + 1] === "=" && code[i + 2] === "=") {
        tokens.push({ type: "operator", value: char + "==" })
        i += 3
      } else if (code[i + 1] === "=") {
        tokens.push({ type: "operator", value: char + "=" })
        i += 2
      } else {
        tokens.push({ type: "operator", value: char })
        i++
      }
      continue
    }

    i++
  }

  return tokens
}
