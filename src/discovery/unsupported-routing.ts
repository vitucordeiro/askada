import { type CallExpression, type Decorator, Node, type SourceFile, SyntaxKind } from "ts-morph"
import type { NestName } from "./nest-imports.ts"
import { readPropertyName } from "./path-expression.ts"

export type UnsupportedRouting = { node: Node; message: string }

const UNSUPPORTED_DECORATORS = ["All", "Head", "Options", "RequestMapping", "Search", "Sse"]

export function findUnsupportedRouting(
  source: SourceFile,
  nestName: NestName,
): UnsupportedRouting[] {
  return source
    .getDescendantsOfKind(SyntaxKind.CallExpression)
    .map((call) => readCall(call, nestName))
    .filter((found) => found !== undefined)
}

function readCall(call: CallExpression, nestName: NestName): UnsupportedRouting | undefined {
  const callee = call.getExpression()
  const name = nestName(callee)
  const decorator = call.getParentIfKind(SyntaxKind.Decorator)

  if (decorator !== undefined && name !== undefined && UNSUPPORTED_DECORATORS.includes(name)) {
    return { node: decorator, message: `@${name} routes are not supported and are not tested` }
  }
  if (isVersioning(name, decorator, call.getArguments()[0], callee)) {
    return { node: call, message: "API versioning is not supported, so paths may be wrong" }
  }
  if (
    Node.isPropertyAccessExpression(callee) &&
    nestName(callee.getExpression()) === "RouterModule"
  ) {
    return { node: call, message: "RouterModule prefixes are not added to the paths" }
  }
  return undefined
}

function isVersioning(
  name: string | undefined,
  decorator: Decorator | undefined,
  argument: Node | undefined,
  callee: Node,
): boolean {
  if (decorator === undefined) {
    return Node.isPropertyAccessExpression(callee) && callee.getName() === "enableVersioning"
  }
  return name === "Version" || (name === "Controller" && hasVersion(argument))
}

function hasVersion(options: Node | undefined): boolean {
  return (
    Node.isObjectLiteralExpression(options) &&
    options
      .getProperties()
      .some(
        (property) =>
          !Node.isSpreadAssignment(property) &&
          readPropertyName(property.getNameNode()) === "version",
      )
  )
}
