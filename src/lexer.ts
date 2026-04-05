export interface Token {
  type: string
  value: string
  quote?: string
  line: number
  col: number
}

export function tokenize(code: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  let line = 1
  let col = 1

  while (i < code.length) {
    const char = code[i]

    if (char === "\n") {
      tokens.push({ type: "newline", value: "\n", line, col })
      i++
      line++
      col = 1
      continue
    }

    if (/\s/.test(char)) {
      i++
      col++
      continue
    }

    if (char === "~") {
      if (code[i + 1] === "[") {
        i += 2
        col += 2
        while (i < code.length && code[i] !== "]") {
          if (code[i] === "\n") { line++; col = 1 }
          else col++
          i++
        }
        i++
        col++
      } else {
        i++
        col++
        while (i < code.length && code[i] !== "\n") {
          i++
          col++
        }
      }
      continue
    }

    if (/[0-9]/.test(char)) {
      const startCol = col
      let value = ""
      let hasDot = false
      while (i < code.length && /[0-9.]/.test(code[i])) {
        if (code[i] === ".") {
          if (hasDot) throw new Error(`Can only have one dot in a number at ${line}:${col}`)
          hasDot = true
        }
        value += code[i]
        i++
        col++
      }
      if (value.endsWith(".")) throw new Error(`Invalid number: trailing dot at ${line}:${col}`)
      tokens.push({ type: "number", value, line, col: startCol })
      continue
    }

    if (/[a-zA-Z]/.test(char)) {
      const startCol = col
      let value = ""
      while (i < code.length && /[a-zA-Z0-9_]/.test(code[i])) {
        value += code[i]
        i++
        col++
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
      tokens.push({ type, value, line, col: startCol })
      continue
    }

    if ((char === "+" && code[i + 1] === "+") || (char === "-" && code[i + 1] === "-")) {
      tokens.push({ type: "operator", value: char + code[i + 1], line, col })
      col += 2
      i += 2
      continue
    }

    if (/[+\-*/%]/.test(char) && code[i + 1] === "=") {
      tokens.push({ type: "operator", value: char + "=", line, col })
      col += 2
      i += 2
      continue
    }

    if (/[+\-*/%]/.test(char)) {
      tokens.push({ type: "arithmetic", value: char, line, col })
      col++
      i++
      continue
    }

    if (/[()]/.test(char)) {
      tokens.push({ type: "parentheses", value: char, line, col })
      col++
      i++
      continue
    }

    if (/[[\]]/.test(char)) {
      tokens.push({ type: "brackets", value: char, line, col })
      col++
      i++
      continue
    }

    if (/[{}]/.test(char)) {
      tokens.push({ type: "braces", value: char, line, col })
      col++
      i++
      continue
    }

    if (char === ";") {
      tokens.push({ type: "semicolon", value: ";", line, col })
      col++
      i++
      continue
    }

    if (char === ".") {
      tokens.push({ type: "dot", value: ".", line, col })
      col++
      i++
      continue
    }

    if (char === "$") {
      const startCol = col
      let value = ""
      i++
      col++
      while (i < code.length && code[i] !== "\n") {
        value += code[i]
        i++
        col++
      }
      tokens.push({ type: "special", value, line, col: startCol })
      continue
    }

    if (char === "'" || char === '"' || char === "`") {
      const startCol = col
      const quote = char
      let value = ""
      i++
      col++
      while (i < code.length && code[i] !== quote) {
        if (code[i] === "\n" && quote !== "`") throw new Error(`Inline strings must not linebreak at ${line}:${col}`)
        if (code[i] === "\n") { line++; col = 1 }
        else col++
        value += code[i]
        i++
      }
      i++
      col++
      tokens.push({ type: "string", value, quote, line, col: startCol })
      continue
    }

    if (char === ":") {
      tokens.push({ type: "colon", value: ":", line, col })
      col++
      i++
      continue
    }

    if (char === ",") {
      tokens.push({ type: "comma", value: ",", line, col })
      col++
      i++
      continue
    }

    if (/[=!<>]/.test(char)) {
      if ((char === "=" || char === "!") && code[i + 1] === "=" && code[i + 2] === "=") {
        tokens.push({ type: "operator", value: char + "==", line, col })
        col += 3
        i += 3
      } else if (code[i + 1] === "=") {
        tokens.push({ type: "operator", value: char + "=", line, col })
        col += 2
        i += 2
      } else {
        tokens.push({ type: "operator", value: char, line, col })
        col++
        i++
      }
      continue
    }

    col++
    i++
  }

  return tokens
}