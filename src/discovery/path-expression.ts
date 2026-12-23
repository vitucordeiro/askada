import { Node, type ObjectLiteralExpression, VariableDeclarationKind } from "ts-morph"

export function resolvePaths(expression: Node | undefined): string[] | undefined {
  if (expression === undefined) {
    return [""]
  }
  if (!Node.isArrayLiteralExpression(expression)) {
    const text = resolveText(expression)
    return text === undefined ? undefined : [text]
  }
  const texts = expression.getElements().map(resolveText)
  if (!texts.every((text) => text !== undefined)) {
    return undefined
  }
  return texts.length === 0 ? [""] : texts
}

export function resolveControllerPaths(argument: Node | undefined): string[] | undefined {
  return Node.isObjectLiteralExpression(argument)
    ? resolvePathProperty(argument)
    : resolvePaths(argument)
}

function resolvePathProperty(options: ObjectLiteralExpression): string[] | undefined {
  let paths: string[] | undefined = [""]
  for (const property of options.getProperties()) {
    if (Node.isSpreadAssignment(property)) {
      return undefined
    }
    const name = property.getNameNode()
    if (Node.isComputedPropertyName(name)) {
      return undefined
    }
    if (readPropertyName(name) === "path") {
      paths = resolvePropertyValue(property)
    }
  }
  return paths
}

function resolvePropertyValue(property: Node): string[] | undefined {
  if (Node.isPropertyAssignment(property)) {
    return resolvePaths(property.getInitializerOrThrow())
  }
  return Node.isShorthandPropertyAssignment(property)
    ? resolvePaths(property.getNameNode())
    : undefined
}

export function readPropertyName(name: Node): string {
  return Node.isStringLiteral(name) ? name.getLiteralValue() : name.getText()
}

function resolveText(expression: Node): string | undefined {
  if (Node.isStringLiteral(expression) || Node.isNoSubstitutionTemplateLiteral(expression)) {
    return expression.getLiteralValue()
  }
  if (
    Node.isAsExpression(expression) ||
    Node.isSatisfiesExpression(expression) ||
    Node.isParenthesizedExpression(expression)
  ) {
    return resolveText(expression.getExpression())
  }
  return Node.isIdentifier(expression) ? resolveConstant(expression) : undefined
}

function resolveConstant(identifier: Node): string | undefined {
  const declaration = identifier.getSourceFile().getVariableDeclaration(identifier.getText())
  const isConstant =
    declaration?.getVariableStatement()?.getDeclarationKind() === VariableDeclarationKind.Const
  const value = isConstant ? declaration.getInitializer() : undefined
  return value === undefined || Node.isIdentifier(value) ? undefined : resolveText(value)
}
