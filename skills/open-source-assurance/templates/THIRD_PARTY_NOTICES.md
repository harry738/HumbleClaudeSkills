# Third-party notices

{{PROJECT}}'s own source code is licensed under [{{SPDX-ID}}](LICENSE). It uses the components below. Each keeps its own licence.

## Runtime dependencies

Pinned in `{{lock file}}`. Licences read from each package's metadata on {{date}}.

| Package | Version | Licence |
|---|---|---|
| {{name}} | {{version}} | {{SPDX-ID}} |

Development and CI tools are not shipped.

## Bundled or installed components

| Component | How it is used | Licence |
|---|---|---|
| {{base image / binary / font / icon set}} | {{bundled / installed at build time / user installs it}} | {{SPDX-ID}} |

{{If you publish a container image, you also distribute the packages inside it; their licence texts are in the image.}}

## AI models and data

| Model or dataset | How it is used | Licence | Notes |
|---|---|---|---|
| {{model}} | {{downloaded by the user at run time / bundled}} | {{licence from the model card}} | {{commercial use allowed? acceptable-use policy?}} |

If you configure a different model, that model's licence applies.

## Name and logo

The {{PROJECT}} name and logo identify the project. The licence grants no trademark rights. You may use them to refer to the project, but not to suggest that a fork or another product is the official {{PROJECT}}.
