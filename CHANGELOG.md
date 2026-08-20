# Changelog

## 0.1.2

- Fixed: root namespace now derives from the `.csproj` filename instead of the workspace folder name.

## 0.1.1

- Fixed: generated folders now use capitalized names (`Controllers`, `Services`, `Repositories`, `Models`).
- Fixed: files are now placed inside the directory containing the `.csproj` instead of the workspace root.

## 0.1.0

- Initial release.
- Generate controller, service, and repository (with optional interfaces) with CRUD operations from a model name.
- Model detection with "create stub" signal when the model is missing.
- Namespace auto-detection and folder placement.
- Optional dependency-injection registration in Program.cs.
