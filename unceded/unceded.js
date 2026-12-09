/* Unceded: audio players fall back to "coming Dec 15" when a track file is missing,
   and the credits page renders images/manifest.js. No dependencies. */
(function () {
  'use strict';
  function soon(audio) {
    if (audio.dataset.soon) return;
    audio.dataset.soon = '1';
    audio.hidden = true;
    var p = document.createElement('p');
    p.className = 'soon';
    p.textContent = 'Audio coming Dec 15.';
    audio.insertAdjacentElement('afterend', p);
  }
  document.querySelectorAll('audio[data-track]').forEach(function (audio) {
    var src = audio.querySelector('source');
    if (src) src.addEventListener('error', function () { soon(audio); });
    audio.addEventListener('error', function () { soon(audio); });
    if (audio.error || audio.networkState === 3) soon(audio);
  });

  var host = document.getElementById('credits-table');
  if (!host || !window.UNCEDED_IMAGES) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var link = function (u, t) { return u ? '<a href="' + esc(u) + '">' + esc(t || u) + '</a>' : ''; };
  var rows = window.UNCEDED_IMAGES.map(function (im) {
    var where = im.track ? 'Track ' + im.track : 'Cover';
    var lic = esc(im.license) + (im.license_url ? ' (' + link(im.license_url, 'license') + ')' : '') + (im.license_basis ? '<br><span class="meta">' + esc(im.license_basis) + '</span>' : '');
    var src = im.archival ? esc(im.source_archive) + (im.archive_id ? '<br>' + esc(im.archive_id) : '') + '<br>' + link(im.source_url, 'source') + (im.commons_url && im.commons_url !== im.source_url ? ' · ' + link(im.commons_url, 'Commons file page') : '') : 'Illustration made for this project';
    return '<tr><td><img src="../' + esc(im.file) + '" alt="' + esc(im.alt) + '" loading="lazy"></td><td>' + where + '</td><td><b>' + esc(im.title) + '</b><br>' + esc(im.pictured) + '</td><td>' + esc(im.creator) + '</td><td>' + esc(im.date) + '</td><td>' + src + '</td><td>' + lic + '</td><td><code>' + esc(im.file) + '</code></td></tr>';
  }).join('');
  host.innerHTML = '<div class="tablewrap"><table class="credits"><thead><tr><th>Image</th><th>Where</th><th>Title and who is pictured</th><th>Creator</th><th>Date</th><th>Source and archive ID</th><th>License or public-domain basis</th><th>File</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
})();
