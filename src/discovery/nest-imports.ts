import { Node, type SourceFile } from "ts-morph"

export type NestName = (expression: Node) => string | undefined

export function readNestImports(source: SourceFile): NestName {
  const names = new Map<string, string>()
  const namespaces = new Set<string>()

  for (const declaration of source.getImportDeclarations()) {
    if (!["@nestjs/common", "@nestjs/core"].includes(declaration.getModuleSpecifierValue())) {
      continue
    }
    for (const specifier of declaration.getNamedImports()) {
      const name = specifier.getName()
      names.set(specifier.getAliasNode()?.getText() ?? name, name)
    }
    const namespace = declaration.getNamespaceImport()
    if (namespace !== undefined) {
      namespaces.add(namespace.getText())
    }
  }

  return (expression) => {
    if (Node.isIdentifier(expression)) {
      return names.get(expression.getText())
    }
    return Node.isPropertyAccessExpression(expression) &&
      namespaces.has(expression.getExpression().getText())
      ? expression.getName()
      : undefined
  }
}
