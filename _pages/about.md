---
layout: about
title: about
permalink: /
subtitle: nkalode2(at)illinois(dot)edu

profile:
  align: right
  image: prof_pic.jpg
  image_circular: true # crops the image to make it circular
  more_info: >

selected_papers: false # replaced by the custom "Publications" list below
social: true # includes social icons at the bottom of the page

announcements:
  enabled: false # includes a list of news items
  scrollable: true # adds a vertical scroll bar if there are more than 3 news items
  limit: 5 # leave blank to include all the news in the `_news` folder

latest_posts:
  enabled: false
  scrollable: true # adds a vertical scroll bar if there are more than 3 new posts items
  limit: 3 # leave blank to include all the blog posts
---

I'm an undergraduate at the University of Illinois, majoring in Mathematics & Computer Science and Statistics.
My research interests span generative modeling and representation learning, both independently and where they intersect.
At present, I'm working under [Prof. Svetlana Lazebnik](https://slazebni.cs.illinois.edu/), studying diffusion models within the broader context of computer vision.
My recent work studies how text-to-image models choose among the meanings of an ambiguous word ([From Noise to Meaning](/sense-selection/)), and how sparse, similarity-aware label smoothing improves classifier calibration ([SSA-LS](/sparse-label-smoothing/), my first solo-authored paper).

Outside of research, I course-assist for STAT 207 (Data Science Exploration) and spend my free time helping train service dogs, working out, and going to concerts.

---

### Education

<div class="d-flex justify-content-between align-items-baseline">
  <strong>University of Illinois Urbana-Champaign</strong>
  <span class="text-muted">2024 – 2028</span>
</div>
<div class="text-muted" style="font-size: 0.95em;">
  B.S. Mathematics & Computer Science &nbsp;·&nbsp; BSLAS Statistics &nbsp;·&nbsp; GPA: 3.98
</div>

---

### Publications

<div class="pub-list">
  <div class="pub">
    <div class="pub-media">
      <a href="/sense-selection/"><img src="/assets/img/publication_preview/sense_selection.png" alt="Eight mustang cars and one horse generated for 'a photo of a mustang in the countryside'" class="pub-thumb" /></a>
    </div>
    <div class="pub-text">
      <a class="pub-title" href="/sense-selection/">From Noise to Meaning: Characterizing Sense Selection in Text-to-Image Models</a><br />
      <strong>Nihar Kalode</strong>, <a href="https://slazebni.cs.illinois.edu/">Svetlana Lazebnik</a><br />
      <strong><em>Preprint</em>, 2026</strong><br />
      <a href="/assets/pdf/sense_selection.pdf">Paper</a> | <a href="/sense-selection/">Project Page</a>
    </div>
  </div>
  <div class="pub">
    <div class="pub-media">
      <a href="/sparse-label-smoothing/"><img src="/assets/img/publication_preview/ssa_ls.png" alt="Reliability diagrams: cross-entropy (ECE 7.26) versus SSA-LS (ECE 3.76)" class="pub-thumb" /></a>
    </div>
    <div class="pub-text">
      <a class="pub-title" href="/sparse-label-smoothing/">Sparsifying Label Smoothing to Better Calibrate Classifiers</a><br />
      <strong>Nihar Kalode</strong><br />
      <strong><em>Preprint</em>, 2026</strong><br />
      <a href="/assets/pdf/ssa_ls.pdf">Paper</a> | <a href="https://github.com/n1hark/Sparse-Similarity-Aware-Label-Smoothing">Code</a> |
      <a href="/sparse-label-smoothing/">Project Page</a>
    </div>
  </div>
</div>

<style>
  .pub-list .pub {
    display: flex;
    align-items: center;
    gap: 1.4rem;
    margin: 0 0 1.8rem;
  }
  .pub-list .pub-media {
    flex: 0 0 38%;
    max-width: 38%;
  }
  .pub-list .pub-text {
    flex: 1 1 auto;
    min-width: 0;
    line-height: 1.6;
  }
  .pub-list .pub-thumb {
    display: block;
    width: 100%;
    height: auto;
    margin: 0;
    padding: 0;
    border-radius: 6px;
    border: 1px solid var(--global-divider-color, #ddd);
    background: #fff;
  }
  .pub-list .pub-title {
    font-weight: 600;
  }
  .pub-list strong {
    font-weight: 600;
  }
  @media (max-width: 640px) {
    .pub-list .pub {
      flex-direction: column;
      align-items: stretch;
      gap: 0.6rem;
    }
    .pub-list .pub-media {
      max-width: 100%;
    }
  }
</style>

---

