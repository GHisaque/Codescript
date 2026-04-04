/*
 ████   ████  █████  ██████  █████  ████  █████  ██████ █████  ██████
██  ██ ██  ██ ██  ██ ██     ██     ██  ██ ██  ██   ██   ██  ██   ██
██     ██  ██ ██  ██ ████    ████  ██     █████    ██   █████    ██
██  ██ ██  ██ ██  ██ ██         ██ ██  ██ ██  ██   ██   ██       ██
 ████   ████  █████  ██████ █████   ████  ██  ██ ██████ ██       ██   ██ v1.0.0 (STABLE)
*/

import { readFileSync } from "fs"
import { extname, resolve } from "path"
import { tokenize } from "./lexer"
import { Parser } from "./parser"
import { createInterpreter } from "./interpreter"

function isSupportedExtension(ext: string): boolean {
  return [".code", ".js", ".ts"].includes(ext)
}

function loadSource(filePath: string): string {
  return readFileSync(filePath, "utf-8")
}

function input(prompt: string)
{
  // like batch's input command, prints something and waits for user input, then returns it as a string
  return new Promise<string>((resolve) => {
    process.stdout.write(prompt)
    process.stdin.resume()
    process.stdin.once("data", (data) => {
      process.stdin.pause()
      resolve(data.toString().trim())
    })
  })
}

function runSource(source: string, interpreter: ReturnType<typeof createInterpreter>): any {
  const tokens = tokenize(source)
  const parser = new Parser(tokens)
  const ast = parser.parseProgram()
  return interpreter.run(ast)
}

async function repl(): Promise<void> {
  const interpreter = createInterpreter()
  while (true) {
    const line = await input("codescript >> ")
    const command = line.trim()
    if (command.length === 0) {
      continue
    }
    if (command.toLowerCase() === "quit" || command.toLowerCase() === "exit") {
      break
    }
    try {
      const result = runSource(line, interpreter)
      if (result !== undefined && result !== null) {
        console.log(result)
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error(error.message)
      } else {
        console.error(error)
      }
    }
  }
}

async function main(): Promise<void> {
  const fileArg = process.argv[2] ?? null
  if (!fileArg) {
    console.log(`
 ████   ████  █████  ██████  █████  ████  █████  ██████ █████  ██████
██  ██ ██  ██ ██  ██ ██     ██     ██  ██ ██  ██   ██   ██  ██   ██
██     ██  ██ ██  ██ ████    ████  ██     █████    ██   █████    ██
██  ██ ██  ██ ██  ██ ██         ██ ██  ██ ██  ██   ██   ██       ██
 ████   ████  █████  ██████ █████   ████  ██  ██ ██████ ██       ██   ██ v1.0.0 (STABLE)
`)
    await repl()
    return
  }

  if (fileArg === "--help" || fileArg === "-h") {
    console.log(`
codes - Runs the REPL
codes <fileName> - Runs the specified file
codes --help/-h - Shows this help message
codes --version/-v - Shows the current version`)
    process.exit(0)
  }

  if (fileArg === "--version" || fileArg === "-v") {
    console.log(`
v1.0.0 (STABLE)`)
    process.exit(0)
  }
  
  if (extname(fileArg).toLowerCase() === ".code") {
    const source = loadSource(fileArg)
    try {
      runSource(source, createInterpreter())
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error(error.message)
      } else {
        console.error(error)
      }
      process.exit(1)
    }
    return
  }

  const resolved = resolve(fileArg)
  const extension = extname(resolved).toLowerCase()

  if (!isSupportedExtension(extension)) {
    console.error(`Unsupported file type: ${extension}. Use .code, .js, or .ts`)
    process.exit(1)
  }

  const source = loadSource(resolved)
  try {
    runSource(source, createInterpreter())
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.error(error.message)
    } else {
      console.error(error)
    }
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
