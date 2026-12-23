#!/bin/bash
# check out, for every textbook repo, the newest revision whose collection files say CC BY 4.0
cd work/openstax
one(){ r=$1; cd $r || return
 git fetch -q --unshallow --filter=blob:none origin 2>/dev/null
 for h in $(git log --format=%H -- collections | head -400); do
   c=$(git ls-tree --name-only $h collections/ | grep 'collection.xml' | head -1)
   if git show $h:$c 2>/dev/null | grep -q 'licenses/by/4.0'; then git checkout -q $h 2>/dev/null; echo "$r CCBY $(git log -1 --format=%cs $h) $(ls modules | wc -l)"; exit 0; fi
 done; echo "$r NONE"; }
export -f one
ls -d osbooks-* | xargs -P 6 -I{} bash -c 'one {}'
