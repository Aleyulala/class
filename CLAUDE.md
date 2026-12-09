# Class — çalışma kuralları

## PR'lar yalnızca bu depoya: Aleyulala/class

Bu depo GitHub'da `DDYapayZeka/SansursuzLokalAIStudyosu-V2` deposunun kopyasıdır (fork).
Kopya depolarda GitHub sitesindeki "Compare & pull request" düğmesi ve `gh pr create`
PR'ı varsayılan olarak **üst depoya (Derin Düşünce)** açar. Bunu istemiyoruz.

- PR'ı her zaman depo adını açıkça yazarak aç:
  `gh api repos/Aleyulala/class/pulls -X POST -f title=… -f head=<dal> -f base=main -F body=@<dosya>`
- `gh pr create` kullanma.
- PR'ı açtıktan sonra yanıttaki `base.repo.full_name` alanının `Aleyulala/class` olduğunu denetle.
- Birleştirme: `gh api repos/Aleyulala/class/pulls/<no>/merge -X PUT -f merge_method=merge`
- `DDYapayZeka/*` depolarına PR, dal, yorum veya başka bir şey gönderme.
