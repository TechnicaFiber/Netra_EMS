# Contributing to Netra_EMS

## Branches

| Branch     | Who can push   |
|------------|----------------|
| `master`   | Admin only (via reviewed pull requests) |
| `tanmay`   | Tanmay         |
| `siddhika` | Siddhika       |
| `shranya`  | Shranya        |
| `shranya_v2` | Shranya      |

## Rules

1. Work and push **only on your own branch**.
2. Change files **only inside `AI/` or `Netra/`**.
3. When ready, open a pull request from your branch into `master`. The admin reviews it and decides whether to merge.

The **Branch guard** check (`.github/workflows/branch-guard.yml`) fails on any push or pull request that breaks rules 1 or 2. The admin won't merge a pull request whose check is red.

## Daily workflow

```bash
git clone https://github.com/TechnicaFiber/Netra_EMS.git
cd Netra_EMS
git checkout <your-branch>        # tanmay / siddhika / shranya / shranya_v2
git pull origin master            # get the latest approved code
# ...edit files in AI/ or Netra/...
git add AI/ Netra/
git commit -m "Describe your change"
git push origin <your-branch>
```
