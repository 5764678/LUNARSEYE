import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { FALLBACK_IMAGE_SRC, FALLBACK_META } from '../../data/fallback'
import { useNasa } from '../../hooks/nasaContext'
import { fmtIsoDate } from '../../lib/format'
import { Provenance } from './CardShell'

/**
 * Featured APOD. The box is sized by the grid, never by the image. The bundled public-domain image is always
 * underneath (with its dominant colour and a tiny blurred preview), and the live picture fades in over it only
 * after the data layer has confirmed it decodes, so there is no broken image box and no layout shift.
 */
export function ApodCard() {
  const { apod } = useNasa()
  const d = apod.data
  const liveSrc = apod.status !== 'fallback' && d.imageUrl ? d.imageUrl : null
  const [shown, setShown] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const showLive = liveSrc !== null && shown === liveSrc && failed !== liveSrc
  const [r, g, b] = FALLBACK_META.average_rgb
  const isFallback = !showLive

  return (
    <article
      aria-labelledby="apod-title"
      className="bento-card isolate flex h-full min-h-[34rem] flex-col justify-between !border-hairline text-white"
      style={{ backgroundColor: `rgb(${r},${g},${b})` }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 scale-110 bg-cover bg-center blur-xl"
        style={{ backgroundImage: `url("${FALLBACK_META.lqip}")` }}
      />
      <img
        src={FALLBACK_IMAGE_SRC}
        alt={isFallback ? FALLBACK_META.alt : ''}
        width={FALLBACK_META.width}
        height={FALLBACK_META.height}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="absolute inset-0 -z-10 h-full w-full object-cover"
        style={{ objectPosition: FALLBACK_META.object_position }}
      />
      {liveSrc && failed !== liveSrc ? (
        <img
          key={liveSrc}
          src={liveSrc}
          alt={showLive ? d.title : ''}
          referrerPolicy="no-referrer"
          decoding="async"
          draggable={false}
          onLoad={() => setShown(liveSrc)}
          onError={() => setFailed(liveSrc)}
          className={`absolute inset-0 -z-10 h-full w-full object-cover transition-opacity duration-[900ms] ease-out ${showLive ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : null}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.88)_0%,rgba(0,0,0,0.72)_36%,rgba(0,0,0,0.2)_66%,rgba(0,0,0,0.1)_100%)]"
      />

      <div className="flex items-start justify-between gap-4 p-6 sm:p-8">
        <h3 className="micro m-0 !text-white/85">APOD</h3>
        <div className="flex flex-col items-end gap-2">
          <span className="micro rounded-full bg-black/60 px-3 py-1.5 !text-white">
            {isFallback ? 'Reference image' : fmtIsoDate(d.date ?? '')}
          </span>
          <Provenance result={apod} reference="Reference" onImage />
        </div>
      </div>

      <div className="flex min-h-[19rem] flex-col justify-end p-6 pt-0 sm:p-8 sm:pt-0">
        <h4 id="apod-title" className="display m-0 line-clamp-3 text-[clamp(1.75rem,3.4vw,3rem)] text-white">
          {isFallback ? FALLBACK_META.title : d.title}
        </h4>
        <p className="m-0 mt-3 line-clamp-3 max-w-[46rem] text-[1rem] leading-relaxed text-white/85">
          {isFallback ? FALLBACK_META.caption : d.caption}
        </p>
        {d.videoNote ? <p className="m-0 mt-2 text-[0.875rem] text-white/80">{d.videoNote}</p> : null}
        <p className="m-0 mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.8125rem] text-white/80">
          <span>{isFallback ? `Image: ${FALLBACK_META.credit}` : d.credit}</span>
          <a
            href={isFallback ? FALLBACK_META.source_url : d.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 rounded-full text-white underline-offset-4 hover:underline"
          >
            {isFallback ? 'About this image' : 'apod.nasa.gov'}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </p>
      </div>
    </article>
  )
}
