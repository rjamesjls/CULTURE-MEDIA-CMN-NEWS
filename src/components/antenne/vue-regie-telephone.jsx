/* eslint-disable react-hooks/refs, @next/next/no-img-element -- « v » transporte des fonctions ref, jamais leur contenu. */
// Régie sur téléphone : affichage seulement, la logique est dans regie-logique.js.
import { Fragment } from 'react';
import Link from 'next/link';
import Camera from './camera';

export default function VueRegieTelephone({ v }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100dvh',
        boxSizing: 'border-box',
        overflow: 'hidden',
        background: '#030304',
        color: '#FFFFFF',
        fontFamily: 'Poppins, sans-serif',
        fontSize: '16px',
        lineHeight: '1.45',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header
        style={{
          flex: 'none',
          background: v.bandeau,
          color: v.bandeauTexte,
          padding: '18px 20px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ minWidth: '0' }}>
          {' '}
          <div
            style={{
              fontFamily: 'Montserrat, sans-serif',
              fontWeight: '900',
              fontStyle: 'italic',
              fontSize: '28px',
              lineHeight: '1.1',
              letterSpacing: '-0.04em',
            }}
          >
            {v.statut}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginTop: '4px', fontWeight: '600', fontSize: '16px' }}>
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ flex: 'none' }}
            >
              <path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z" />
            </svg>
            {v.auditeurs}
          </div>
        </div>
        {v.pret.voix && (
          <>
            <button
              onClick={v.antenne}
              style={{
                flex: 'none',
                minHeight: '48px',
                padding: '0 18px',
                border: '0',
                borderRadius: '24px',
                background: '#030304',
                color: '#FFFFFF',
                fontWeight: '600',
                fontSize: '15px',
              }}
            >
              {v.antenneNom}
            </button>
          </>
        )}
      </header>

      {v.vA && (
        <>
          <main
            style={{ flex: '1', minHeight: '0', padding: '14px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ minWidth: '0' }}>
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: '600',
                    lineHeight: '1.3',
                    marginBottom: '4px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    color: '#FFFFFF',
                  }}
                >
                  Preview : {v.prevNom}
                </div>
                <div
                  aria-label="Preview"
                  role="group"
                  style={{
                    position: 'relative',
                    boxSizing: 'border-box',
                    aspectRatio: '16 / 9',
                    overflow: 'hidden',
                    border: '3px solid #FFFFFF',
                    borderRadius: '12px',
                    background: '#030304',
                  }}
                >
                  {v.pCam && (
                    <>
                      <Camera flux={v.flux} />
                      <div style={{ position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none', containerType: 'inline-size' }}>
                        {v.pBande && (
                          <>
                            <div
                              className="bn"
                              style={{
                                position: 'absolute',
                                left: '0',
                                right: '0',
                                bottom: '0',
                                minHeight: '8.4cqw',
                                display: 'flex',
                                alignItems: 'stretch',
                                background: 'rgba(3, 3, 4, 0.9)',
                                color: '#FFFFFF',
                              }}
                            >
                              <div
                                style={{
                                  boxSizing: 'border-box',
                                  flex: 'none',
                                  maxWidth: '56cqw',
                                  padding: '1cqw 5cqw 1cqw 3.4cqw',
                                  background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, calc(100% - 2.6cqw) 100%, 0 100%)',
                                  color: '#030304',
                                  display: 'flex',
                                  alignItems: 'center',
                                  fontFamily: 'Montserrat, sans-serif',
                                  fontWeight: '900',
                                  fontStyle: 'italic',
                                  letterSpacing: '-0.03em',
                                  lineHeight: '1.05',
                                  fontSize: '4.4cqw',
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                {v.pGrand}
                              </div>
                              {v.pABas && (
                                <>
                                  <div
                                    className="bs"
                                    style={{
                                      flex: '1',
                                      minWidth: '0',
                                      padding: '0.8cqw 3.4cqw 0.8cqw 1.4cqw',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '1.8cqw',
                                      fontWeight: '500',
                                      fontSize: '2.9cqw',
                                      lineHeight: '1.25',
                                    }}
                                  >
                                    {v.pAQui && (
                                      <>
                                        <span
                                          style={{
                                            flex: 'none',
                                            maxWidth: '24cqw',
                                            fontFamily: 'Montserrat, sans-serif',
                                            fontWeight: '800',
                                            fontSize: '3.8cqw',
                                            lineHeight: '1.05',
                                            color: '#FCC817',
                                          }}
                                        >
                                          {v.pQui}
                                        </span>
                                      </>
                                    )}
                                    <span style={{ minWidth: '0', overflowWrap: 'anywhere' }}>{v.pBas}</span>
                                  </div>
                                </>
                              )}
                            </div>
                          </>
                        )}
                        {v.pDefile && (
                          <>
                            <div
                              style={{
                                position: 'absolute',
                                left: '0',
                                right: '0',
                                bottom: '0',
                                height: '8.4cqw',
                                display: 'flex',
                                background: 'rgba(3, 3, 4, 0.9)',
                                color: '#FFFFFF',
                              }}
                            >
                              <div
                                style={{
                                  position: 'relative',
                                  zIndex: '1',
                                  flex: 'none',
                                  padding: '0 4cqw 0 3.6cqw',
                                  background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, calc(100% - 2.2cqw) 100%, 0 100%)',
                                  color: '#030304',
                                  display: 'flex',
                                  alignItems: 'center',
                                  fontFamily: 'Montserrat, sans-serif',
                                  fontWeight: '800',
                                  letterSpacing: '-0.02em',
                                  lineHeight: '1.1',
                                  fontSize: '3.6cqw',
                                }}
                              >
                                {v.pHaut}
                              </div>
                              <div style={{ flex: '1', minWidth: '0', overflow: 'hidden', lineHeight: '8.4cqw', fontWeight: '600', fontSize: '3.4cqw' }}>
                                <span className="df">{v.pBas}</span>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </>
                  )}
                  {v.pEcr && (
                    <>
                      <div style={{ position: 'absolute', inset: '0', containerType: 'inline-size' }}>
                        <div
                          style={{
                            boxSizing: 'border-box',
                            width: '100%',
                            height: '100%',
                            padding: '7cqw',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            gap: '2.4cqw',
                            background: v.pEcrFond,
                            color: v.pEcrEncre,
                          }}
                        >
                          <div
                            style={{
                              fontFamily: 'Montserrat, sans-serif',
                              fontWeight: '900',
                              fontStyle: 'italic',
                              fontSize: '9.6cqw',
                              lineHeight: '1',
                              letterSpacing: '-0.04em',
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {v.pEcrTitre}
                          </div>
                          <div style={{ fontWeight: '500', fontSize: '4cqw', lineHeight: '1.3', overflowWrap: 'anywhere' }}>{v.pEcrTexte}</div>
                          {v.pEcrLogo && (
                            <>
                              <img
                                src={v.pEcrImg}
                                alt="Logo AFOLUKU"
                                style={{ position: 'absolute', right: '5cqw', bottom: '4cqw', width: '19cqw', height: 'auto' }}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                  {v.pExemple && (
                    <>
                      <svg
                        role="img"
                        aria-label="Image d’exemple du clip"
                        viewBox="0 0 320 180"
                        preserveAspectRatio="xMidYMid slice"
                        style={{ display: 'block', width: '100%', height: '100%' }}
                      >
                        <rect width="320" height="180" fill="#0D069B" />
                        <g className="fa" style={{ transformOrigin: '70px -10px', animationPlayState: v.pMarche }}>
                          <path d="M70 -10L20 190H120Z" fill="#FCC817" opacity="0.55" />
                        </g>
                        <g className="fa fa2" style={{ transformOrigin: '250px -10px', animationPlayState: v.pMarche }}>
                          <path d="M250 -10L200 190H300Z" fill="#FFFFFF" opacity="0.4" />
                        </g>
                        <circle cx="160" cy="92" r="54" fill="#E30613" />
                        <g className="sa" style={{ animationPlayState: v.pMarche }} fill="#030304">
                          <circle cx="160" cy="68" r="17" />
                          <path d="M132 150C132 104 142 90 160 90C178 90 188 104 188 150Z" />
                          <path d="M178 100L198 78L190 70" fill="none" stroke="#030304" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
                        </g>
                        <g className="sa sa2" style={{ animationPlayState: v.pMarche }} fill="#030304">
                          <circle cx="6" cy="176" r="15" />
                          <circle cx="30" cy="173" r="15" />
                          <circle cx="54" cy="170" r="15" />
                          <circle cx="78" cy="176" r="15" />
                          <circle cx="102" cy="173" r="15" />
                          <circle cx="126" cy="170" r="15" />
                          <circle cx="150" cy="176" r="15" />
                          <circle cx="174" cy="173" r="15" />
                          <circle cx="198" cy="170" r="15" />
                          <circle cx="222" cy="176" r="15" />
                          <circle cx="246" cy="173" r="15" />
                          <circle cx="270" cy="170" r="15" />
                          <circle cx="294" cy="176" r="15" />
                          <circle cx="318" cy="173" r="15" />
                        </g>
                      </svg>
                    </>
                  )}
                  {v.pReelle && (
                    <>
                      <video
                        ref={v.pRef}
                        src={v.pUrl}
                        muted
                        playsInline
                        aria-label="Vidéo du titre"
                        style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
                      ></video>
                    </>
                  )}
                  {v.pLogoBlanc && (
                    <>
                      <div
                        style={{
                          position: 'absolute',
                          top: '5%',
                          right: '3%',
                          width: '14%',
                          boxSizing: 'border-box',
                          padding: '0.7% 1.4%',
                          borderRadius: '5% / 16%',
                          background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
                          pointerEvents: 'none',
                        }}
                      >
                        <img src="/antenne/logo-noir.png" alt="Logo AFOLUKU" style={{ display: 'block', width: '100%', height: 'auto' }} />
                      </div>
                    </>
                  )}
                  {v.pOnde && (
                    <>
                      <div
                        aria-hidden="true"
                        style={{ boxSizing: 'border-box', height: '100%', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '2px' }}
                      >
                        {v.pBarres.map((b, i_b) => (
                          <Fragment key={i_b}>
                            <div ref={b.ref} style={{ flex: '1', minWidth: '0', height: b.h, borderRadius: '99px', background: b.c }}></div>
                          </Fragment>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div style={{ minWidth: '0' }}>
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: '600',
                    lineHeight: '1.3',
                    marginBottom: '4px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    color: '#FCC817',
                  }}
                >
                  À l’antenne : {v.antNom}
                </div>
                <div
                  aria-label="À l’antenne"
                  role="group"
                  style={{
                    position: 'relative',
                    boxSizing: 'border-box',
                    aspectRatio: '16 / 9',
                    overflow: 'hidden',
                    border: '3px solid #E30613',
                    borderRadius: '12px',
                    background: '#030304',
                  }}
                >
                  {v.aCam && (
                    <>
                      <Camera flux={v.flux} />
                      <div style={{ position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none', containerType: 'inline-size' }}>
                        {v.aBande && (
                          <>
                            <div
                              className="bn"
                              style={{
                                position: 'absolute',
                                left: '0',
                                right: '0',
                                bottom: '0',
                                minHeight: '8.4cqw',
                                display: 'flex',
                                alignItems: 'stretch',
                                background: 'rgba(3, 3, 4, 0.9)',
                                color: '#FFFFFF',
                              }}
                            >
                              <div
                                style={{
                                  boxSizing: 'border-box',
                                  flex: 'none',
                                  maxWidth: '56cqw',
                                  padding: '1cqw 5cqw 1cqw 3.4cqw',
                                  background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, calc(100% - 2.6cqw) 100%, 0 100%)',
                                  color: '#030304',
                                  display: 'flex',
                                  alignItems: 'center',
                                  fontFamily: 'Montserrat, sans-serif',
                                  fontWeight: '900',
                                  fontStyle: 'italic',
                                  letterSpacing: '-0.03em',
                                  lineHeight: '1.05',
                                  fontSize: '4.4cqw',
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                {v.aGrand}
                              </div>
                              {v.aABas && (
                                <>
                                  <div
                                    className="bs"
                                    style={{
                                      flex: '1',
                                      minWidth: '0',
                                      padding: '0.8cqw 3.4cqw 0.8cqw 1.4cqw',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '1.8cqw',
                                      fontWeight: '500',
                                      fontSize: '2.9cqw',
                                      lineHeight: '1.25',
                                    }}
                                  >
                                    {v.aAQui && (
                                      <>
                                        <span
                                          style={{
                                            flex: 'none',
                                            maxWidth: '24cqw',
                                            fontFamily: 'Montserrat, sans-serif',
                                            fontWeight: '800',
                                            fontSize: '3.8cqw',
                                            lineHeight: '1.05',
                                            color: '#FCC817',
                                          }}
                                        >
                                          {v.aQui}
                                        </span>
                                      </>
                                    )}
                                    <span style={{ minWidth: '0', overflowWrap: 'anywhere' }}>{v.aBas}</span>
                                  </div>
                                </>
                              )}
                            </div>
                          </>
                        )}
                        {v.aDefile && (
                          <>
                            <div
                              style={{
                                position: 'absolute',
                                left: '0',
                                right: '0',
                                bottom: '0',
                                height: '8.4cqw',
                                display: 'flex',
                                background: 'rgba(3, 3, 4, 0.9)',
                                color: '#FFFFFF',
                              }}
                            >
                              <div
                                style={{
                                  position: 'relative',
                                  zIndex: '1',
                                  flex: 'none',
                                  padding: '0 4cqw 0 3.6cqw',
                                  background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, calc(100% - 2.2cqw) 100%, 0 100%)',
                                  color: '#030304',
                                  display: 'flex',
                                  alignItems: 'center',
                                  fontFamily: 'Montserrat, sans-serif',
                                  fontWeight: '800',
                                  letterSpacing: '-0.02em',
                                  lineHeight: '1.1',
                                  fontSize: '3.6cqw',
                                }}
                              >
                                {v.aHaut}
                              </div>
                              <div style={{ flex: '1', minWidth: '0', overflow: 'hidden', lineHeight: '8.4cqw', fontWeight: '600', fontSize: '3.4cqw' }}>
                                <span className="df">{v.aBas}</span>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </>
                  )}
                  {v.aEcr && (
                    <>
                      <div style={{ position: 'absolute', inset: '0', containerType: 'inline-size' }}>
                        <div
                          style={{
                            boxSizing: 'border-box',
                            width: '100%',
                            height: '100%',
                            padding: '7cqw',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            gap: '2.4cqw',
                            background: v.aEcrFond,
                            color: v.aEcrEncre,
                          }}
                        >
                          <div
                            style={{
                              fontFamily: 'Montserrat, sans-serif',
                              fontWeight: '900',
                              fontStyle: 'italic',
                              fontSize: '9.6cqw',
                              lineHeight: '1',
                              letterSpacing: '-0.04em',
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {v.aEcrTitre}
                          </div>
                          <div style={{ fontWeight: '500', fontSize: '4cqw', lineHeight: '1.3', overflowWrap: 'anywhere' }}>{v.aEcrTexte}</div>
                          {v.aEcrLogo && (
                            <>
                              <img
                                src={v.aEcrImg}
                                alt="Logo AFOLUKU"
                                style={{ position: 'absolute', right: '5cqw', bottom: '4cqw', width: '19cqw', height: 'auto' }}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                  {v.aExemple && (
                    <>
                      <svg
                        role="img"
                        aria-label="Image d’exemple du clip"
                        viewBox="0 0 320 180"
                        preserveAspectRatio="xMidYMid slice"
                        style={{ display: 'block', width: '100%', height: '100%' }}
                      >
                        <rect width="320" height="180" fill="#0D069B" />
                        <g className="fa" style={{ transformOrigin: '70px -10px', animationPlayState: v.aMarche }}>
                          <path d="M70 -10L20 190H120Z" fill="#FCC817" opacity="0.55" />
                        </g>
                        <g className="fa fa2" style={{ transformOrigin: '250px -10px', animationPlayState: v.aMarche }}>
                          <path d="M250 -10L200 190H300Z" fill="#FFFFFF" opacity="0.4" />
                        </g>
                        <circle cx="160" cy="92" r="54" fill="#E30613" />
                        <g className="sa" style={{ animationPlayState: v.aMarche }} fill="#030304">
                          <circle cx="160" cy="68" r="17" />
                          <path d="M132 150C132 104 142 90 160 90C178 90 188 104 188 150Z" />
                          <path d="M178 100L198 78L190 70" fill="none" stroke="#030304" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
                        </g>
                        <g className="sa sa2" style={{ animationPlayState: v.aMarche }} fill="#030304">
                          <circle cx="6" cy="176" r="15" />
                          <circle cx="30" cy="173" r="15" />
                          <circle cx="54" cy="170" r="15" />
                          <circle cx="78" cy="176" r="15" />
                          <circle cx="102" cy="173" r="15" />
                          <circle cx="126" cy="170" r="15" />
                          <circle cx="150" cy="176" r="15" />
                          <circle cx="174" cy="173" r="15" />
                          <circle cx="198" cy="170" r="15" />
                          <circle cx="222" cy="176" r="15" />
                          <circle cx="246" cy="173" r="15" />
                          <circle cx="270" cy="170" r="15" />
                          <circle cx="294" cy="176" r="15" />
                          <circle cx="318" cy="173" r="15" />
                        </g>
                      </svg>
                    </>
                  )}
                  {v.aReelle && (
                    <>
                      <video
                        ref={v.aRef}
                        src={v.aUrl}
                        muted
                        playsInline
                        aria-label="Vidéo du titre"
                        style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
                      ></video>
                    </>
                  )}
                  {v.aMention && (
                    <>
                      <div style={{ position: 'absolute', inset: '0', pointerEvents: 'none', containerType: 'inline-size' }}>
                        <div
                          style={{
                            position: 'absolute',
                            top: '2.8cqw',
                            left: '3cqw',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.7cqw',
                            padding: '0.5cqw 1.1cqw',
                            borderRadius: '0.4cqw',
                            background: '#E30613',
                            color: '#FFFFFF',
                            fontFamily: 'Montserrat, sans-serif',
                            fontWeight: '800',
                            fontSize: '1.9cqw',
                            lineHeight: '1.2',
                            letterSpacing: '0.02em',
                          }}
                        >
                          <span
                            className="pt"
                            aria-hidden="true"
                            style={{ width: '1.1cqw', height: '1.1cqw', borderRadius: '50%', background: '#FFFFFF' }}
                          ></span>
                          {v.mentionTexte}
                        </div>
                      </div>
                    </>
                  )}
                  {v.aLogoBlanc && (
                    <>
                      <div
                        style={{
                          position: 'absolute',
                          top: '5%',
                          right: '3%',
                          width: '14%',
                          boxSizing: 'border-box',
                          padding: '0.7% 1.4%',
                          borderRadius: '5% / 16%',
                          background: 'linear-gradient(100deg, #FFE98F 0%, #FCC817 50%, #F59E00 100%)',
                          pointerEvents: 'none',
                        }}
                      >
                        <img src="/antenne/logo-noir.png" alt="Logo AFOLUKU" style={{ display: 'block', width: '100%', height: 'auto' }} />
                      </div>
                    </>
                  )}
                  {v.aOnde && (
                    <>
                      <div
                        aria-hidden="true"
                        style={{ boxSizing: 'border-box', height: '100%', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '2px' }}
                      >
                        {v.aBarres.map((b, i_b) => (
                          <Fragment key={i_b}>
                            <div ref={b.ref} style={{ flex: '1', minWidth: '0', height: b.h, borderRadius: '99px', background: b.c }}></div>
                          </Fragment>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div role="group" aria-label="Préécoute au casque" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={v.preLire}
                aria-pressed={v.preLit}
                style={{
                  flex: 'none',
                  minHeight: '44px',
                  padding: '0 12px',
                  border: '0',
                  borderRadius: '14px',
                  background: '#0D069B',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontWeight: '600',
                  fontSize: '15px',
                }}
              >
                <svg
                  aria-hidden="true"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ flex: 'none' }}
                >
                  <path d={v.preIcone} />
                </svg>
                {v.preNom}
              </button>
              <input
                id="position-preview"
                type="range"
                min="0"
                max={v.preTotal}
                step="0.1"
                value={v.prePos}
                onChange={v.preAller}
                aria-label="Position de la préécoute"
                style={{ flex: '1', minWidth: '0', height: '44px', margin: '0', accentColor: '#A5A2FF' }}
              />
              <span style={{ flex: 'none', fontSize: '14px', fontWeight: '600', minWidth: '40px', textAlign: 'right' }}>{v.preTemps}</span>
              <button
                onClick={v.ouvrirReg}
                aria-expanded={v.regPre}
                aria-label="Réglages du Preview : départ et volume"
                style={{
                  flex: 'none',
                  width: '44px',
                  height: '44px',
                  padding: '0',
                  border: '0',
                  borderRadius: '12px',
                  background: v.regFond,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke={v.regTrait} strokeWidth="2.4" strokeLinecap="round">
                  <path d="M3 7H19M3 15H19" />
                  <circle cx="8" cy="7" r="2.6" fill={v.regTrait} />
                  <circle cx="14" cy="15" r="2.6" fill={v.regTrait} />
                </svg>
              </button>
            </div>
            <div role="group" aria-label="Image à préparer dans Preview" style={{ display: 'flex', gap: '8px' }}>
              {v.sources.map((x, i_x) => (
                <Fragment key={i_x}>
                  <button
                    onClick={x.choisir}
                    aria-pressed={x.actif}
                    disabled={x.non}
                    style={{
                      flex: '1',
                      minHeight: '44px',
                      padding: '0 6px',
                      border: '0',
                      borderRadius: '14px',
                      background: x.fond,
                      color: x.texte,
                      fontWeight: '600',
                      fontSize: '15px',
                    }}
                  >
                    {x.nom}
                  </button>
                </Fragment>
              ))}
              {v.pret.camera && (
                <>
                  <button
                    onClick={v.retourner}
                    aria-label={`${v.camNom}, retourner`}
                    style={{
                      flex: 'none',
                      width: '48px',
                      minHeight: '44px',
                      padding: '0',
                      border: '0',
                      borderRadius: '14px',
                      background: '#3A3B48',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg
                      aria-hidden="true"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5" />
                    </svg>
                  </button>
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={v.passer}
                disabled={v.pareil}
                aria-label={v.passerAide}
                style={{
                  boxSizing: 'border-box',
                  flex: '1.3',
                  minWidth: '0',
                  minHeight: '50px',
                  padding: '0 8px',
                  fontSize: '15px',
                  border: '0',
                  borderRadius: '14px',
                  background: v.passerFond,
                  color: v.passerTexte,
                  fontFamily: 'Poppins, sans-serif',
                  fontWeight: '600',
                }}
              >
                {v.passerNom}
              </button>
              {v.pret.enregistrement && (
                <>
                  <button
                    onClick={v.enregistrer}
                    aria-pressed={v.enr}
                    style={{
                      flex: '1',
                      minHeight: '50px',
                      padding: '0 8px',
                      border: '0',
                      borderRadius: '14px',
                      background: v.eFond,
                      color: v.eTexte,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontWeight: '600',
                      fontSize: '15px',
                    }}
                  >
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 22 22" style={{ flex: 'none' }}>
                      <path d={v.eIcone} fill={v.eRond} />
                    </svg>
                    <span>{v.eNom}</span>
                  </button>
                </>
              )}
            </div>
            {v.pasRegPre && (
              <>
                <button
                  onClick={v.basculerVideo}
                  aria-pressed={v.videoPublic}
                  style={{
                    boxSizing: 'border-box',
                    width: '100%',
                    minHeight: '46px',
                    padding: '0 16px',
                    border: '0',
                    borderRadius: '14px',
                    background: v.vFond,
                    color: v.vTexte,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    fontWeight: '600',
                  }}
                >
                  <span>{v.vNom}</span>
                  <span
                    aria-hidden="true"
                    style={{
                      flex: 'none',
                      boxSizing: 'border-box',
                      width: '46px',
                      height: '28px',
                      padding: '4px',
                      borderRadius: '14px',
                      background: v.vRail,
                      display: 'flex',
                      justifyContent: v.vCote,
                    }}
                  >
                    <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: v.vFond }}></span>
                  </span>
                </button>
              </>
            )}
            {v.regB && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderRadius: '16px', background: '#1B1C25', padding: '10px 12px' }}>
                  <div style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}>
                    {v.bandes.map((b, i_b) => (
                      <Fragment key={i_b}>
                        <button
                          onClick={b.choisir}
                          aria-pressed={b.actif}
                          style={{
                            flex: 'none',
                            minHeight: '44px',
                            padding: '0 13px',
                            border: '0',
                            borderRadius: '22px',
                            background: b.fond,
                            color: b.texte,
                            fontWeight: '600',
                            fontSize: '15px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {b.nom}
                        </button>
                      </Fragment>
                    ))}
                    <button
                      onClick={v.mentionSuivante}
                      aria-label={v.mentionAide}
                      style={{
                        order: '9',
                        flex: 'none',
                        minHeight: '44px',
                        padding: '0 13px',
                        border: '0',
                        borderRadius: '22px',
                        background: '#E30613',
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: '15px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {v.mentionAide}
                    </button>
                    <button
                      onClick={v.bAjouter}
                      aria-label="Ajouter une bande"
                      style={{
                        flex: 'none',
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0 0px',
                        border: '2px dashed #FCC817',
                        borderRadius: '22px',
                        background: '#1B1C25',
                        color: '#FCC817',
                        fontWeight: '600',
                        fontSize: '22px',
                      }}
                    >
                      +
                    </button>
                  </div>
                  {v.bUne && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <input
                          id="bande-haut"
                          type="text"
                          value={v.bHaut}
                          onChange={v.bEcrireHaut}
                          aria-label={v.bLHaut}
                          placeholder={v.bLHaut}
                          style={{
                            display: 'block',
                            boxSizing: 'border-box',
                            width: '100%',
                            height: '44px',
                            padding: '0 10px',
                            border: '0',
                            borderRadius: '12px',
                            background: '#FFFFFF',
                            color: '#030304',
                            fontFamily: 'Poppins, sans-serif',
                            fontSize: '16px',
                            fontWeight: '500',
                          }}
                        />
                        <input
                          id="bande-bas"
                          type="text"
                          value={v.bBas}
                          onChange={v.bEcrireBas}
                          aria-label={v.bLBas}
                          placeholder={v.bLBas}
                          style={{
                            display: 'block',
                            boxSizing: 'border-box',
                            width: '100%',
                            height: '44px',
                            padding: '0 10px',
                            border: '0',
                            borderRadius: '12px',
                            background: '#FFFFFF',
                            color: '#030304',
                            fontFamily: 'Poppins, sans-serif',
                            fontSize: '16px',
                            fontWeight: '500',
                          }}
                        />
                      </div>
                    </>
                  )}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={v.bAntenne}
                      disabled={v.bAttend}
                      style={{
                        flex: '1.4',
                        minWidth: '0',
                        minHeight: '44px',
                        padding: '0 8px',
                        border: '0',
                        borderRadius: '14px',
                        lineHeight: '1.2',
                        background: v.bFond,
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: '15px',
                      }}
                    >
                      {v.bNom}
                    </button>
                    <button
                      onClick={v.logoBascule}
                      aria-pressed={v.logoOui}
                      style={{
                        boxSizing: 'border-box',
                        flex: '1',
                        minHeight: '44px',
                        padding: '0 10px',
                        fontSize: '15px',
                        border: '0',
                        borderRadius: '14px',
                        background: v.logoFond,
                        color: v.logoTexte,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontWeight: '600',
                      }}
                    >
                      <span>Logo</span>
                      <span
                        aria-hidden="true"
                        style={{
                          flex: 'none',
                          boxSizing: 'border-box',
                          width: '46px',
                          height: '28px',
                          padding: '4px',
                          borderRadius: '14px',
                          background: v.logoRail,
                          display: 'flex',
                          justifyContent: v.logoCote,
                        }}
                      >
                        <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: v.logoFond }}></span>
                      </span>
                    </button>
                    <button
                      onClick={v.fermerB}
                      style={{
                        flex: 'none',
                        minHeight: '44px',
                        padding: '0 14px',
                        border: '0',
                        borderRadius: '14px',
                        background: '#3A3B48',
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: '15px',
                      }}
                    >
                      Fermer
                    </button>
                  </div>
                </div>
              </>
            )}
            {v.regPre && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderRadius: '16px', background: '#1B1C25', padding: '10px 12px' }}>
                  {v.depOk && (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <label htmlFor="depart" style={{ flex: '1', minWidth: '0', fontWeight: '600', fontSize: '15px', lineHeight: '1.25' }}>
                          Départ antenne
                        </label>
                        <input
                          id="depart"
                          type="text"
                          inputMode="numeric"
                          value={v.depTexte}
                          onChange={v.depEcrire}
                          onBlur={v.depValider}
                          onKeyDown={v.depTouche}
                          aria-label="Départ à l’antenne, minutes et secondes"
                          style={{
                            flex: 'none',
                            boxSizing: 'border-box',
                            width: '74px',
                            height: '44px',
                            padding: '0 6px',
                            border: '0',
                            borderRadius: '12px',
                            background: '#FFFFFF',
                            color: '#030304',
                            fontFamily: 'Poppins, sans-serif',
                            fontSize: '16px',
                            fontWeight: '600',
                            textAlign: 'center',
                          }}
                        />
                        <button
                          onClick={v.depIci}
                          style={{
                            flex: 'none',
                            minHeight: '44px',
                            padding: '0 12px',
                            border: '0',
                            borderRadius: '12px',
                            background: '#FCC817',
                            color: '#030304',
                            fontWeight: '600',
                            fontSize: '15px',
                          }}
                        >
                          Partir d’ici
                        </button>
                      </div>
                    </>
                  )}
                  {v.depNon && (
                    <>
                      <div style={{ minHeight: '44px', display: 'flex', alignItems: 'center', color: '#D6D7E0', fontSize: '15px', lineHeight: '1.35' }}>
                        Pour choisir le départ, choisis un titre pas encore lancé.
                      </div>
                    </>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600', fontSize: '15px' }}>
                    Volume casque
                    <input
                      id="volume-casque"
                      type="range"
                      min="0"
                      max="100"
                      value={v.volPre}
                      onChange={v.reglerPre}
                      style={{ flex: '1', minWidth: '0', height: '44px', margin: '0', accentColor: '#A5A2FF' }}
                    />
                    <span style={{ flex: '0 0 50px', textAlign: 'right' }}>{v.volPre} %</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600', fontSize: '15px', lineHeight: '1.2' }}>
                    <span style={{ flex: '0 0 108px' }}>Direct pendant la préécoute</span>
                    <input
                      id="volume-direct-casque"
                      type="range"
                      min="0"
                      max="100"
                      value={v.volDir}
                      onChange={v.reglerDir}
                      style={{ flex: '1', minWidth: '0', height: '44px', margin: '0', accentColor: '#FCC817' }}
                    />
                    <span style={{ flex: '0 0 50px', textAlign: 'right' }}>{v.volDirNom}</span>
                  </label>
                </div>
              </>
            )}
            {v.pasRegPre && (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    borderRadius: '18px',
                    background: '#FCC817',
                    color: '#030304',
                    padding: '8px 10px 8px 16px',
                  }}
                >
                  <div style={{ flex: '1', minWidth: '0', lineHeight: '1.25' }}>
                    <div
                      style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: '800', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                    >
                      {v.cNom}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', whiteSpace: 'nowrap' }}>
                      {v.cPos} sur {v.cDuree}
                      <div
                        aria-hidden="true"
                        style={{ flex: '1', minWidth: '0', maxWidth: '70px', height: '18px', display: 'flex', alignItems: 'center', gap: '2px' }}
                      >
                        {v.petites.map((b, i_b) => (
                          <Fragment key={i_b}>
                            <div ref={b.ref} style={{ flex: '1', minWidth: '0', height: b.h, borderRadius: '99px', background: b.c }}></div>
                          </Fragment>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={v.lire}
                    aria-label={v.lNom}
                    style={{
                      flex: 'none',
                      width: '48px',
                      height: '48px',
                      border: '0',
                      borderRadius: '50%',
                      background: '#030304',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                      <path d={v.lIcone} fill="#FCC817" />
                    </svg>
                  </button>
                  <button
                    onClick={v.stop}
                    aria-label="Arrêter la musique"
                    style={{
                      flex: 'none',
                      width: '48px',
                      height: '48px',
                      border: '0',
                      borderRadius: '50%',
                      background: '#030304',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                      <path d="M5 5H21V21H5Z" fill="#FCC817" />
                    </svg>
                  </button>
                  <button
                    onClick={v.suivant}
                    aria-label="Titre suivant"
                    style={{
                      flex: 'none',
                      width: '48px',
                      height: '48px',
                      border: '0',
                      borderRadius: '50%',
                      background: '#030304',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                      <path d="M22 4H18V22H22ZM3 4V22L16 13Z" fill="#FCC817" />
                    </svg>
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontWeight: '600' }}>
                  <label htmlFor="volume-musique">Musique</label>
                  <input
                    id="volume-musique"
                    type="range"
                    min="0"
                    max="100"
                    value={v.volM}
                    onChange={v.reglerM}
                    style={{ flex: '1', minWidth: '0', height: '44px', accentColor: '#FCC817' }}
                  />
                  <span style={{ flex: '0 0 46px', textAlign: 'right' }}>{v.volM} %</span>
                  {v.pret.camera && (
                    <>
                      <button
                        onClick={v.ouvrirB}
                        style={{
                          flex: 'none',
                          minHeight: '44px',
                          padding: '0 14px',
                          border: '0',
                          borderRadius: '12px',
                          background: '#3A3B48',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        Bandes
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
            {v.pret.voix && (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  <button
                    onPointerDown={v.boutonBas}
                    onPointerUp={v.boutonHaut}
                    onPointerCancel={v.boutonAnnule}
                    onClick={v.boutonClavier}
                    aria-pressed={v.parle}
                    aria-label="Parler à l’antenne"
                    style={{
                      width: '104px',
                      height: '104px',
                      border: '0',
                      borderRadius: '50%',
                      background: v.rond,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      touchAction: 'none',
                      userSelect: 'none',
                      WebkitTouchCallout: 'none',
                    }}
                  >
                    <svg
                      aria-hidden="true"
                      width="56"
                      height="56"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={v.rondTrait}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="9" y="2.5" width="6" height="12" rx="3" />
                      <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" />
                    </svg>
                  </button>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '22px', lineHeight: '1.2' }}>{v.tNom}</div>
                    <div style={{ color: '#D6D7E0', fontSize: '15px' }}>{v.tAide}</div>
                  </div>
                </div>
              </>
            )}
            {v.pasVoix && (
              <>
                <button
                  onClick={v.mBascule}
                  aria-pressed={v.monitor}
                  style={{
                    boxSizing: 'border-box',
                    width: '100%',
                    minHeight: '48px',
                    padding: '0 14px',
                    border: '0',
                    borderRadius: '14px',
                    background: '#0D069B',
                    color: '#FFFFFF',
                    fontWeight: '600',
                    fontSize: '16px',
                    margin: '0',
                  }}
                >
                  {v.mNom}
                </button>
              </>
            )}
          </main>
        </>
      )}
      {v.vM && (
        <>
          <main style={{ flex: '1', minHeight: '0', overflowY: 'auto', background: '#FCC817', color: '#030304', padding: '20px' }}>
            <div
              style={{
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: '900',
                fontStyle: 'italic',
                fontSize: '32px',
                lineHeight: '1.1',
                letterSpacing: '-0.03em',
              }}
            >
              {v.cNom}
            </div>
            <div style={{ fontWeight: '500' }}>{v.cInfo}</div>
            <div style={{ marginTop: '14px', borderRadius: '16px', background: '#030304' }}>
              <div
                aria-hidden="true"
                style={{ boxSizing: 'border-box', height: '72px', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '3px' }}
              >
                {v.barres.map((b, i_b) => (
                  <Fragment key={i_b}>
                    <div ref={b.ref} style={{ flex: '1', minWidth: '0', height: b.h, borderRadius: '99px', background: b.c }}></div>
                  </Fragment>
                ))}
              </div>
            </div>
            <input
              id="position"
              type="range"
              min="0"
              max={v.cSec}
              value={v.pos}
              onChange={v.deplacer}
              aria-label="Position dans le titre"
              style={{ display: 'block', boxSizing: 'border-box', width: '100%', height: '44px', margin: '4px 0 0', accentColor: '#030304' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: '600' }}>
              <span>{v.cPos}</span>
              <span>{v.cDuree}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', margin: '10px 0 14px' }}>
              <button
                onClick={v.precedent}
                aria-label="Titre précédent"
                style={{
                  flex: 'none',
                  width: '56px',
                  height: '56px',
                  border: '0',
                  borderRadius: '50%',
                  background: '#030304',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                  <path d="M4 4H8V22H4ZM23 4V22L10 13Z" fill="#FCC817" />
                </svg>
              </button>
              <button
                onClick={v.lire}
                aria-label={v.lNom}
                style={{
                  flex: 'none',
                  width: '76px',
                  height: '76px',
                  border: '0',
                  borderRadius: '50%',
                  background: '#030304',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                  <path d={v.lIcone} fill="#FCC817" />
                </svg>
              </button>
              <button
                onClick={v.stop}
                aria-label="Arrêter la musique"
                style={{
                  flex: 'none',
                  width: '56px',
                  height: '56px',
                  border: '0',
                  borderRadius: '50%',
                  background: '#030304',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                  <path d="M5 5H21V21H5Z" fill="#FCC817" />
                </svg>
              </button>
              <button
                onClick={v.suivant}
                aria-label="Titre suivant"
                style={{
                  flex: 'none',
                  width: '56px',
                  height: '56px',
                  border: '0',
                  borderRadius: '50%',
                  background: '#030304',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
                  <path d="M22 4H18V22H22ZM3 4V22L16 13Z" fill="#FCC817" />
                </svg>
              </button>
            </div>
            <button
              onClick={v.mBascule}
              aria-pressed={v.monitor}
              data-retour=""
              style={{
                boxSizing: 'border-box',
                width: '100%',
                minHeight: '52px',
                margin: '14px 0',
                padding: '0 14px',
                border: '0',
                borderRadius: '26px',
                background: v.monitor ? '#030304' : '#0D069B',
                color: '#FFFFFF',
                fontWeight: '600',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
              }}
            >
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flex: 'none' }}
              >
                <path d={v.mIcone} />
              </svg>
              {v.mNom}
            </button>

            <div style={{ fontWeight: '600', marginBottom: '6px' }}>Boucle</div>
            <div role="group" aria-label="Mode boucle" style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
              {v.boucles.map((b, i_b) => (
                <Fragment key={i_b}>
                  <button
                    onClick={b.choisir}
                    aria-pressed={b.actif}
                    style={{
                      flex: `${b.l} 1 0`,
                      minWidth: '0',
                      minHeight: '50px',
                      padding: '0 6px',
                      border: '2px solid #030304',
                      borderRadius: '14px',
                      background: b.fond,
                      color: b.texte,
                      fontWeight: '600',
                      fontSize: '14px',
                      lineHeight: '1.2',
                    }}
                  >
                    {b.nom}
                  </button>
                </Fragment>
              ))}
            </div>
            {v.parSelection && (
              <>
                <label style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '44px', marginBottom: '6px', fontWeight: '500' }}>
                  <input
                    id="coche-cours"
                    type="checkbox"
                    checked={v.cCoche}
                    onChange={v.cCocher}
                    style={{ flex: 'none', width: '24px', height: '24px', accentColor: '#030304' }}
                  />
                  Garder ce titre dans la boucle
                </label>
              </>
            )}
            <button
              aria-pressed={v.alea}
              onClick={v.melanger}
              style={{
                width: '100%',
                minHeight: '50px',
                padding: '0 10px',
                border: '2px solid #030304',
                borderRadius: '25px',
                background: v.aFond,
                color: v.aTexte,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontWeight: '600',
                fontSize: '15px',
              }}
            >
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke={v.aTexte}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
              </svg>
              {v.aNom}
            </button>
            {v.silence && (
              <>
                <p style={{ margin: '12px 0 0', fontWeight: '600' }}>{v.sansSon}</p>
              </>
            )}
            <div style={{ margin: '20px -20px 0', padding: '18px 20px', background: '#030304', color: '#FFFFFF' }}>
              <div
                style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 20px', marginBottom: '10px' }}
              >
                <h2 style={{ margin: '0', fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '22px' }}>Timeline</h2>
                <div style={{ fontSize: '15px', color: '#D6D7E0' }}>{v.reste}</div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <div tabIndex="0" aria-label="Timeline des titres" style={{ flex: '1', minWidth: '0', overflowX: 'auto', paddingBottom: '4px' }}>
                  <div style={{ position: 'relative', minWidth: v.largeur, paddingTop: '12px' }}>
                    <div style={{ display: 'flex', gap: '3px' }}>
                      {v.blocs.map((k, i_k) => (
                        <Fragment key={i_k}>
                          <button
                            onPointerDown={k.prise}
                            onPointerMove={k.glisse}
                            onPointerUp={k.lache}
                            onPointerCancel={k.annule}
                            onClick={k.clavier}
                            aria-pressed={k.choisi}
                            aria-label={k.aide}
                            style={{
                              position: 'relative',
                              zIndex: k.z,
                              transform: k.t,
                              outlineOffset: '-4px',
                              touchAction: 'none',
                              userSelect: 'none',
                              cursor: k.curseur,
                              flex: k.taille,
                              marginLeft: k.recul,
                              minWidth: '36px',
                              height: '84px',
                              padding: '0',
                              border: '0',
                              borderRadius: '10px',
                              background: k.fond,
                              color: k.texte,
                              textAlign: 'left',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'center',
                              gap: '4px',
                              overflow: 'hidden',
                            }}
                          >
                            <span
                              style={{
                                margin: '0 7px',
                                fontFamily: 'Montserrat, sans-serif',
                                fontWeight: '800',
                                fontSize: '13px',
                                lineHeight: '1.2',
                                maxHeight: '47px',
                                overflow: 'hidden',
                              }}
                            >
                              {k.nom}
                            </span>
                            <span style={{ margin: '0 7px', fontSize: '13px', whiteSpace: 'nowrap' }}>{k.quand}</span>
                            {k.gauche && (
                              <>
                                <span
                                  aria-hidden="true"
                                  style={{
                                    position: 'absolute',
                                    top: '0',
                                    bottom: '0',
                                    left: '0',
                                    width: '12px',
                                    cursor: 'ew-resize',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                ></span>
                              </>
                            )}
                            {k.droite && (
                              <>
                                <span
                                  aria-hidden="true"
                                  style={{
                                    position: 'absolute',
                                    top: '0',
                                    bottom: '0',
                                    right: '0',
                                    width: '12px',
                                    cursor: 'ew-resize',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                ></span>
                              </>
                            )}
                          </button>
                        </Fragment>
                      ))}
                    </div>
                    <div style={{ position: 'relative', height: '50px' }}>
                      {v.jonctions.map((j, i_j) => (
                        <Fragment key={i_j}>
                          <button
                            onClick={j.ouvrir}
                            aria-expanded={j.ouvert}
                            aria-label={j.aide}
                            title={j.aide}
                            style={{
                              position: 'absolute',
                              top: '5px',
                              left: j.x,
                              marginLeft: '-20px',
                              width: '40px',
                              height: '40px',
                              padding: '0',
                              border: '0',
                              borderRadius: '50%',
                              background: j.fond,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="22"
                              height="22"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke={j.trait}
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              style={{ flex: 'none' }}
                            >
                              <path d={j.icone} />
                            </svg>
                          </button>
                        </Fragment>
                      ))}
                    </div>
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '0',
                        height: '24px',
                        left: v.aiguille,
                        width: '4px',
                        marginLeft: '-2px',
                        borderRadius: '2px',
                        background: '#E30613',
                      }}
                    ></div>
                    {v.glisseEnCours && (
                      <>
                        <div
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            zIndex: '3',
                            top: '6px',
                            height: '96px',
                            left: v.insertion,
                            width: '6px',
                            marginLeft: '-4px',
                            borderRadius: '3px',
                            background: '#FFFFFF',
                          }}
                        ></div>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={v.ouvrirAjout}
                  aria-expanded={v.ajout}
                  aria-label="Ajouter un son à la timeline"
                  style={{
                    flex: 'none',
                    width: '48px',
                    height: '84px',
                    marginTop: '12px',
                    padding: '0',
                    border: '2px dashed #FCC817',
                    borderRadius: '10px',
                    background: '#1B1C25',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" stroke="#FCC817" strokeWidth="4" strokeLinecap="round">
                    <path d="M13 3V23M3 13H23" />
                  </svg>
                </button>
              </div>
              {v.longue && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginTop: '8px' }}>
                    <button
                      onClick={v.versDebut}
                      style={{
                        flex: '1',
                        minHeight: '44px',
                        border: '0',
                        borderRadius: '12px',
                        background: '#2A2B36',
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: '15px',
                      }}
                    >
                      Voir avant
                    </button>
                    <button
                      onClick={v.versFin}
                      style={{
                        flex: '1',
                        minHeight: '44px',
                        border: '0',
                        borderRadius: '12px',
                        background: '#2A2B36',
                        color: '#FFFFFF',
                        fontWeight: '600',
                        fontSize: '15px',
                      }}
                    >
                      Voir après
                    </button>
                  </div>
                </>
              )}
              <div aria-live="polite">
                {v.aSupprime && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        marginTop: '10px',
                        padding: '6px 6px 6px 16px',
                        borderRadius: '14px',
                        background: '#FFFFFF',
                        color: '#030304',
                        fontWeight: '600',
                        fontSize: '15px',
                      }}
                    >
                      <span>{v.nomSupprime} supprimé de la timeline</span>
                      <button
                        onClick={v.remettre}
                        style={{
                          flex: 'none',
                          minHeight: '44px',
                          padding: '0 18px',
                          border: '0',
                          borderRadius: '10px',
                          background: '#030304',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                  </>
                )}
              </div>
              {v.trOuvert && (
                <>
                  <div style={{ marginTop: '12px', border: '2px solid #FCC817', borderRadius: '16px', background: '#2A2B36', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                      <div style={{ minWidth: '0' }}>
                        <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '20px', lineHeight: '1.25' }}>Transition</div>
                        <div style={{ color: '#D6D7E0', fontSize: '15px' }}>{v.trEntre}</div>
                      </div>
                      <button
                        onClick={v.trFermer}
                        style={{
                          flex: 'none',
                          minHeight: '44px',
                          padding: '0 16px',
                          border: '0',
                          borderRadius: '22px',
                          background: '#030304',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        Fermer
                      </button>
                    </div>
                    <div role="group" aria-label="Type de transition" style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                      {v.trTypes.map((x, i_x) => (
                        <Fragment key={i_x}>
                          <button
                            onClick={x.choisir}
                            aria-pressed={x.actif}
                            style={{
                              flex: '1',
                              minHeight: '52px',
                              padding: '0 6px',
                              border: '0',
                              borderRadius: '14px',
                              background: x.fond,
                              color: x.texte,
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0 8px',
                              fontWeight: '600',
                              fontSize: '15px',
                            }}
                          >
                            {x.nom}
                          </button>
                        </Fragment>
                      ))}
                    </div>
                    {v.trFondu && (
                      <>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px', fontWeight: '600' }}>
                          Durée
                          <input
                            id="duree-fondu"
                            type="range"
                            min="1"
                            max="12"
                            value={v.trSec}
                            onChange={v.trRegler}
                            style={{ flex: '1', minWidth: '0', height: '44px', margin: '0', accentColor: '#FCC817' }}
                          />
                          <span style={{ flex: '0 0 48px', textAlign: 'right' }}>{v.trSec} s</span>
                        </label>
                      </>
                    )}
                    {v.trJingle && (
                      <>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                          {v.jingles.map((g, i_g) => (
                            <Fragment key={i_g}>
                              <button
                                onClick={g.choisir}
                                aria-pressed={g.actif}
                                style={{
                                  minHeight: '46px',
                                  padding: '0 16px',
                                  border: '0',
                                  borderRadius: '23px',
                                  background: g.fond,
                                  color: g.texte,
                                  fontWeight: '600',
                                  fontSize: '15px',
                                }}
                              >
                                {g.nom}
                              </button>
                            </Fragment>
                          ))}
                          <label
                            style={{
                              position: 'relative',
                              minHeight: '46px',
                              boxSizing: 'border-box',
                              padding: '0 16px',
                              border: '2px dashed #FCC817',
                              borderRadius: '23px',
                              color: '#FCC817',
                              display: 'flex',
                              alignItems: 'center',
                              fontWeight: '600',
                              fontSize: '15px',
                              cursor: 'pointer',
                            }}
                          >
                            Importer un jingle
                            <input
                              type="file"
                              accept="audio/*,video/*"
                              onChange={v.importerJingle}
                              style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0', cursor: 'pointer' }}
                            />
                          </label>
                        </div>
                      </>
                    )}
                    <div style={{ marginTop: '10px', fontSize: '15px', color: '#D6D7E0' }}>{v.trPhrase}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '12px' }}>
                      <button
                        onClick={v.trEcouter}
                        aria-pressed={v.trLit}
                        style={{
                          flex: '1 1 190px',
                          minHeight: '50px',
                          padding: '0 14px',
                          border: '0',
                          borderRadius: '14px',
                          background: '#0D069B',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        {v.trEcouterNom}
                      </button>
                      <button
                        onClick={v.trPartout}
                        style={{
                          flex: '1 1 190px',
                          minHeight: '50px',
                          padding: '0 14px',
                          border: '2px solid #FFFFFF',
                          borderRadius: '14px',
                          background: '#2A2B36',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        {v.trPartoutNom}
                      </button>
                    </div>
                  </div>
                </>
              )}
              {v.ajout && (
                <>
                  <div style={{ marginTop: '14px', border: '2px solid #FCC817', borderRadius: '16px', background: '#2A2B36', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                      <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '20px', lineHeight: '1.25' }}>Ajouter un son</div>
                      <button
                        onClick={v.fermerAjout}
                        style={{
                          flex: 'none',
                          minHeight: '44px',
                          padding: '0 16px',
                          border: '0',
                          borderRadius: '22px',
                          background: '#030304',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        Fermer
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '14px' }}>
                      <input
                        type="search"
                        aria-label="Chercher dans la bibliothèque"
                        placeholder="Chercher un titre ou un artiste"
                        value={v.cherche}
                        onChange={v.chercher}
                        style={{
                          flex: '1 1 220px',
                          minWidth: '0',
                          boxSizing: 'border-box',
                          height: '50px',
                          padding: '0 16px',
                          border: '0',
                          borderRadius: '12px',
                          background: '#FFFFFF',
                          color: '#030304',
                          fontFamily: 'Poppins, sans-serif',
                          fontSize: '16px',
                        }}
                      />
                      <label
                        style={{
                          flex: '1 1 180px',
                          minHeight: '50px',
                          boxSizing: 'border-box',
                          padding: '0 16px',
                          borderRadius: '12px',
                          background: '#FCC817',
                          color: '#030304',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: '600',
                          cursor: 'pointer',
                          position: 'relative',
                        }}
                      >
                        Importer un fichier
                        <input
                          type="file"
                          multiple
                          accept="audio/*,video/*"
                          onChange={v.importer}
                          style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0', cursor: 'pointer' }}
                        />
                      </label>
                    </div>
                    <div aria-live="polite" style={{ fontSize: '15px', color: '#FCC817', fontWeight: '600' }}>
                      {v.aNote && (
                        <>
                          <div style={{ marginTop: '10px' }}>{v.note}</div>
                        </>
                      )}
                    </div>
                    <div tabIndex="0" aria-label="Bibliothèque" style={{ marginTop: '10px', maxHeight: '300px', overflowY: 'auto' }}>
                      {v.biblio.map((b, i_b) => (
                        <Fragment key={i_b}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '60px', borderTop: '1px solid #4A4B5A' }}>
                            <div style={{ flex: '1', minWidth: '0' }}>
                              <div style={{ fontWeight: '600', lineHeight: '1.3' }}>{b.nom}</div>
                              <div style={{ fontSize: '14px', color: '#D6D7E0' }}>{b.info}</div>
                            </div>
                            <button
                              onClick={b.ecouter}
                              aria-pressed={b.lit}
                              aria-label={b.aideCasque}
                              style={{
                                flex: 'none',
                                width: '44px',
                                height: '44px',
                                padding: '0',
                                border: '0',
                                borderRadius: '12px',
                                background: '#0D069B',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <svg
                                aria-hidden="true"
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#FFFFFF"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                style={{ flex: 'none' }}
                              >
                                <path d={b.casque} />
                              </svg>
                            </button>
                            <button
                              onClick={b.ajouter}
                              aria-label={b.aide}
                              style={{
                                flex: 'none',
                                minHeight: '44px',
                                padding: '0 16px',
                                marginRight: '8px',
                                border: '0',
                                borderRadius: '22px',
                                background: b.fond,
                                color: b.texte,
                                fontWeight: '600',
                                fontSize: '15px',
                              }}
                            >
                              {b.bouton}
                            </button>
                          </div>
                        </Fragment>
                      ))}
                      {v.biblioVide && (
                        <>
                          <p style={{ margin: '14px 0', color: '#D6D7E0' }}>Aucun titre trouvé dans la bibliothèque.</p>
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
              <p style={{ margin: '10px 0 0', fontSize: '15px', color: '#D6D7E0' }}>
                Tire le bord d’un morceau pour le réduire ou le rallonger. Attrape-le au milieu pour le déplacer. Clique dessus pour le modifier : ça ne le
                lance pas. Le rond entre deux morceaux règle la transition.
              </p>
              {v.edition && (
                <>
                  <div style={{ marginTop: '16px', border: '2px solid #FFFFFF', borderRadius: '16px', background: '#2A2B36', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                      <div style={{ minWidth: '0' }}>
                        <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '20px', lineHeight: '1.25' }}>{v.morceau}</div>
                        <div style={{ color: '#D6D7E0', fontSize: '15px' }}>{v.eInfo}</div>
                      </div>
                      <div style={{ flex: 'none', display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px' }}>
                        {v.eLancable && (
                          <>
                            <button
                              onClick={v.supprimer}
                              aria-label="Supprimer ce son de la timeline"
                              style={{
                                minHeight: '44px',
                                padding: '0 16px',
                                border: '0',
                                borderRadius: '22px',
                                background: '#E30613',
                                color: '#FFFFFF',
                                fontWeight: '600',
                                fontSize: '15px',
                              }}
                            >
                              Supprimer
                            </button>
                          </>
                        )}
                        <button
                          onClick={v.fermer}
                          style={{
                            minHeight: '44px',
                            padding: '0 16px',
                            border: '0',
                            borderRadius: '22px',
                            background: '#030304',
                            color: '#FFFFFF',
                            fontWeight: '600',
                            fontSize: '15px',
                          }}
                        >
                          Fermer
                        </button>
                      </div>
                    </div>
                    <div style={{ marginTop: '14px', fontSize: '15px', color: '#D6D7E0' }}>
                      Clique sur l’onde pour faire apparaître la sélection, puis tire les poignées. Clique encore pour l’enlever.
                    </div>
                    <div
                      aria-hidden="true"
                      onPointerDown={v.ondeBas}
                      onPointerMove={v.ondeBouge}
                      onPointerUp={v.ondeHaut}
                      onPointerCancel={v.ondeAnnule}
                      style={{
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px',
                        height: '112px',
                        margin: '14px 0 16px',
                        cursor: 'crosshair',
                        touchAction: 'pan-y',
                        userSelect: 'none',
                      }}
                    >
                      {v.enSel && (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              top: '0',
                              bottom: '0',
                              left: v.pA,
                              width: v.pL,
                              background: 'rgba(255,255,255,0.22)',
                              pointerEvents: 'none',
                            }}
                          ></div>
                          <div
                            style={{
                              position: 'absolute',
                              zIndex: '2',
                              top: '-6px',
                              bottom: '-6px',
                              left: v.pA,
                              width: '4px',
                              marginLeft: '-2px',
                              borderRadius: '2px',
                              background: '#FFFFFF',
                              pointerEvents: 'none',
                            }}
                          >
                            <div
                              style={{
                                position: 'absolute',
                                left: '-12px',
                                top: '50%',
                                marginTop: '-20px',
                                boxSizing: 'border-box',
                                width: '28px',
                                height: '40px',
                                borderRadius: '10px',
                                border: '3px solid #030304',
                                background: '#FFFFFF',
                              }}
                            ></div>
                          </div>
                          <div
                            style={{
                              position: 'absolute',
                              zIndex: '2',
                              top: '-6px',
                              bottom: '-6px',
                              left: v.pB,
                              width: '4px',
                              marginLeft: '-2px',
                              borderRadius: '2px',
                              background: '#FFFFFF',
                              pointerEvents: 'none',
                            }}
                          >
                            <div
                              style={{
                                position: 'absolute',
                                left: '-12px',
                                top: '50%',
                                marginTop: '-20px',
                                boxSizing: 'border-box',
                                width: '28px',
                                height: '40px',
                                borderRadius: '10px',
                                border: '3px solid #030304',
                                background: '#FFFFFF',
                              }}
                            ></div>
                          </div>
                        </>
                      )}
                      {v.aCurseur && (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              zIndex: '1',
                              top: '-8px',
                              bottom: '-8px',
                              left: v.pC,
                              width: '2px',
                              marginLeft: '-1px',
                              background: '#A5A2FF',
                              pointerEvents: 'none',
                            }}
                          >
                            <div
                              style={{
                                position: 'absolute',
                                left: '-6px',
                                top: '-6px',
                                width: '14px',
                                height: '14px',
                                borderRadius: '50%',
                                background: '#A5A2FF',
                              }}
                            ></div>
                          </div>
                        </>
                      )}
                      {v.enEcoute && (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              zIndex: '1',
                              top: '-4px',
                              bottom: '-4px',
                              left: v.tete,
                              width: '4px',
                              marginLeft: '-2px',
                              borderRadius: '2px',
                              background: '#FFFFFF',
                            }}
                          ></div>
                        </>
                      )}
                      {v.onde.map((o, i_o) => (
                        <Fragment key={i_o}>
                          <div style={{ flex: '1', minWidth: '0', height: o.h, borderRadius: '3px', background: o.c }}></div>
                        </Fragment>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px', marginBottom: '10px', fontSize: '15px', fontWeight: '500' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span aria-hidden="true" style={{ width: '16px', height: '16px', borderRadius: '4px', background: '#FCC817' }}></span>Jaune : on
                        l’entend
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span aria-hidden="true" style={{ width: '16px', height: '16px', borderRadius: '4px', background: '#E30613' }}></span>Rouge : coupé
                      </span>
                      {v.aBips && (
                        <>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span aria-hidden="true" style={{ width: '16px', height: '16px', borderRadius: '4px', background: '#A5A2FF' }}></span>Bleu : bip
                          </span>
                        </>
                      )}
                      {v.enSel && (
                        <>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span aria-hidden="true" style={{ width: '16px', height: '16px', borderRadius: '4px', background: '#FFFFFF' }}></span>Blanc : ta
                            sélection
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      onClick={v.ecouter}
                      aria-pressed={v.enEcoute}
                      style={{
                        width: '100%',
                        minHeight: '54px',
                        margin: '4px 0 6px',
                        padding: '0 14px',
                        border: '0',
                        borderRadius: '14px',
                        background: v.cFond,
                        color: v.cTexte,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '12px',
                        fontWeight: '600',
                      }}
                    >
                      <svg
                        aria-hidden="true"
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={v.cTexte}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ flex: 'none' }}
                      >
                        <path d="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1ZM20 14h-3v6h2a1 1 0 0 0 1-1Z" />
                      </svg>
                      {v.cBouton}
                    </button>
                    <div style={{ marginBottom: '12px', fontSize: '15px', color: '#D6D7E0' }}>
                      Dans ton casque seulement : le public continue d’entendre la radio.
                    </div>
                    {v.enSel && (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '4px 28px' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600' }}>
                              <label htmlFor="coupe-debut" style={{ flex: '1' }}>
                                De
                              </label>
                              <button
                                onClick={v.aMoins}
                                aria-label="De, un dixième de seconde avant"
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  border: '0',
                                  borderRadius: '12px',
                                  background: '#030304',
                                  color: '#FCC817',
                                  fontSize: '24px',
                                  lineHeight: '1',
                                }}
                              >
                                −
                              </button>
                              <span style={{ flex: '0 0 74px', textAlign: 'center' }}>{v.eDebut}</span>
                              <button
                                onClick={v.aPlus}
                                aria-label="De, un dixième de seconde après"
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  border: '0',
                                  borderRadius: '12px',
                                  background: '#030304',
                                  color: '#FCC817',
                                  fontSize: '24px',
                                  lineHeight: '1',
                                }}
                              >
                                +
                              </button>
                            </div>
                            <input
                              id="coupe-debut"
                              type="range"
                              min="0"
                              max={v.eTotal}
                              step="0.1"
                              value={v.eA}
                              onChange={v.setA}
                              style={{ display: 'block', boxSizing: 'border-box', width: '100%', height: '40px', margin: '0', accentColor: '#FFFFFF' }}
                            />
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600' }}>
                              <label htmlFor="coupe-fin" style={{ flex: '1' }}>
                                Jusqu’à
                              </label>
                              <button
                                onClick={v.bMoins}
                                aria-label="Jusqu’à, un dixième de seconde avant"
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  border: '0',
                                  borderRadius: '12px',
                                  background: '#030304',
                                  color: '#FCC817',
                                  fontSize: '24px',
                                  lineHeight: '1',
                                }}
                              >
                                −
                              </button>
                              <span style={{ flex: '0 0 74px', textAlign: 'center' }}>{v.eFin}</span>
                              <button
                                onClick={v.bPlus}
                                aria-label="Jusqu’à, un dixième de seconde après"
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  border: '0',
                                  borderRadius: '12px',
                                  background: '#030304',
                                  color: '#FCC817',
                                  fontSize: '24px',
                                  lineHeight: '1',
                                }}
                              >
                                +
                              </button>
                            </div>
                            <input
                              id="coupe-fin"
                              type="range"
                              min="0"
                              max={v.eTotal}
                              step="0.1"
                              value={v.eB}
                              onChange={v.setB}
                              style={{ display: 'block', boxSizing: 'border-box', width: '100%', height: '40px', margin: '0', accentColor: '#FFFFFF' }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '12px' }}>
                      <button
                        onClick={v.appliquer}
                        style={{
                          flex: '1 1 200px',
                          minHeight: '54px',
                          padding: '0 14px',
                          border: '0',
                          borderRadius: '27px',
                          background: '#FCC817',
                          color: '#030304',
                          fontWeight: '600',
                        }}
                      >
                        {v.apNom}
                      </button>
                      {v.enSel && (
                        <>
                          <button
                            onClick={v.biper}
                            style={{
                              flex: '1 1 200px',
                              minHeight: '54px',
                              padding: '0 14px',
                              border: '0',
                              borderRadius: '27px',
                              background: '#A5A2FF',
                              color: '#030304',
                              fontWeight: '600',
                            }}
                          >
                            Mettre un bip dessus
                          </button>
                        </>
                      )}
                    </div>
                    <div style={{ marginTop: '14px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', margin: '0 0 8px' }}>
                        <button
                          onClick={v.moinsDebut}
                          style={{
                            flex: '1 1 150px',
                            minHeight: '50px',
                            padding: '0 10px',
                            border: '0',
                            borderRadius: '14px',
                            background: '#030304',
                            color: '#FCC817',
                            fontWeight: '600',
                            fontSize: '15px',
                          }}
                        >
                          Enlever 10 s au début
                        </button>
                        <button
                          onClick={v.moinsFin}
                          style={{
                            flex: '1 1 150px',
                            minHeight: '50px',
                            padding: '0 10px',
                            border: '0',
                            borderRadius: '14px',
                            background: '#030304',
                            color: '#FCC817',
                            fontWeight: '600',
                            fontSize: '15px',
                          }}
                        >
                          Enlever 10 s à la fin
                        </button>
                      </div>
                    </div>
                    {v.aCoupes && (
                      <>
                        <div style={{ marginBottom: '4px' }}>
                          <div style={{ fontWeight: '600', marginBottom: '8px' }}>Passages modifiés</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {v.coupes.map((q, i_q) => (
                              <Fragment key={i_q}>
                                <button
                                  onClick={q.rendre}
                                  aria-label={q.aide}
                                  style={{
                                    minHeight: '44px',
                                    padding: '0 14px',
                                    border: '0',
                                    borderRadius: '22px',
                                    background: q.fond,
                                    color: q.texte,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    fontWeight: '600',
                                    fontSize: '15px',
                                  }}
                                >
                                  {q.nom}
                                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" stroke={q.texte} strokeWidth="2.6" strokeLinecap="round">
                                    <path d="M2 2L12 12M12 2L2 12" />
                                  </svg>
                                </button>
                              </Fragment>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                    {v.aBips && (
                      <>
                        <div
                          style={{
                            marginTop: '12px',
                            borderRadius: '14px',
                            background: '#1B1C25',
                            padding: '8px 14px',
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: '4px 16px',
                          }}
                        >
                          <label style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: '12px', fontWeight: '600' }}>
                            Volume du bip
                            <input
                              id="volume-bip"
                              type="range"
                              min="0"
                              max="100"
                              value={v.volBip}
                              onChange={v.reglerBip}
                              style={{ flex: '1', minWidth: '0', height: '44px', accentColor: '#A5A2FF' }}
                            />
                            <span style={{ flex: '0 0 46px', textAlign: 'right' }}>{v.volBip} %</span>
                          </label>
                          <button
                            onClick={v.testerBip}
                            style={{
                              minHeight: '44px',
                              padding: '0 18px',
                              border: '2px solid #A5A2FF',
                              borderRadius: '22px',
                              background: '#1B1C25',
                              color: '#A5A2FF',
                              fontWeight: '600',
                              fontSize: '15px',
                            }}
                          >
                            Tester le bip
                          </button>
                        </div>
                      </>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '12px' }}>
                      <button
                        onClick={v.entier}
                        style={{
                          flex: '1 1 150px',
                          minHeight: '50px',
                          padding: '0 14px',
                          border: '2px solid #FFFFFF',
                          borderRadius: '25px',
                          background: '#2A2B36',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        Remettre en entier
                      </button>
                      {v.eLancable && (
                        <>
                          <button
                            onClick={v.eLancer}
                            style={{
                              flex: '1 1 150px',
                              minHeight: '50px',
                              padding: '0 14px',
                              border: '2px solid #0D069B',
                              borderRadius: '25px',
                              background: '#0D069B',
                              color: '#FFFFFF',
                              fontWeight: '600',
                              fontSize: '15px',
                            }}
                          >
                            Lancer maintenant
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <h1 style={{ margin: '24px 0 12px', fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '22px', lineHeight: '1.2' }}>
              File d’attente
            </h1>
            {v.file.map((t, i_t) => (
              <Fragment key={i_t}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '56px', borderTop: '1px solid #A57F00' }}>
                  {v.parSelection && (
                    <>
                      <input
                        id={t.champ}
                        type="checkbox"
                        checked={t.coche}
                        onChange={t.cocher}
                        aria-label={t.aideCoche}
                        style={{ flex: 'none', width: '24px', height: '24px', margin: '0 4px 0 0', accentColor: '#030304' }}
                      />
                    </>
                  )}
                  <div style={{ flex: '1', minWidth: '0' }}>
                    <div style={{ fontWeight: '600', lineHeight: '1.3' }}>{t.nom}</div>
                    <div style={{ fontSize: '14px' }}>{t.info}</div>
                  </div>
                  <button
                    onClick={t.ecouter}
                    aria-pressed={t.lit}
                    aria-label={t.aideCasque}
                    style={{
                      flex: 'none',
                      width: '44px',
                      height: '44px',
                      padding: '0',
                      border: '0',
                      borderRadius: '12px',
                      background: '#0D069B',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg
                      aria-hidden="true"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ flex: 'none' }}
                    >
                      <path d={t.casque} />
                    </svg>
                  </button>
                  <button
                    onClick={t.monter}
                    aria-label="Passer plus tôt"
                    style={{
                      flex: 'none',
                      width: '44px',
                      height: '44px',
                      border: '0',
                      borderRadius: '12px',
                      background: '#030304',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg
                      aria-hidden="true"
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="#FCC817"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 12L10 6L16 12" />
                    </svg>
                  </button>
                  <button
                    onClick={t.retirer}
                    aria-label="Retirer"
                    style={{
                      flex: 'none',
                      width: '44px',
                      height: '44px',
                      border: '0',
                      borderRadius: '12px',
                      background: '#030304',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round">
                      <path d="M5 5L15 15M15 5L5 15" />
                    </svg>
                  </button>
                </div>
              </Fragment>
            ))}
            {v.fileVide && (
              <>
                <p>La file est vide.</p>
              </>
            )}
            <Link
              href="/admin/regie/musique"
              style={{
                marginTop: '14px',
                minHeight: '52px',
                borderRadius: '26px',
                background: '#030304',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
                fontWeight: '600',
              }}
            >
              Importer ou ajouter un titre
            </Link>
          </main>
        </>
      )}
      {v.vP && (
        <>
          <main style={{ flex: '1', minHeight: '0', overflowY: 'auto', padding: '20px' }}>
            <h1
              style={{
                margin: '0 0 14px',
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: '900',
                fontStyle: 'italic',
                fontSize: '38px',
                lineHeight: '1',
                letterSpacing: '-0.04em',
              }}
            >
              Messages
            </h1>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {v.messages.map((m, i_m) => (
                <Fragment key={i_m}>
                  <div style={{ background: m.fond, borderRadius: '16px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>
                      <div style={{ fontWeight: '600' }}>{m.de}</div>
                      <div>{m.texte}</div>
                    </div>
                    <button
                      onClick={m.passer}
                      style={{
                        alignSelf: 'flex-start',
                        minHeight: '44px',
                        padding: '0 18px',
                        border: '0',
                        borderRadius: '22px',
                        background: m.bFond,
                        color: m.bTexte,
                        fontWeight: '600',
                        fontSize: '15px',
                      }}
                    >
                      {m.bNom}
                    </button>
                  </div>
                </Fragment>
              ))}
            </div>
            <p style={{ margin: '14px 0 0', color: '#B4B6C6', fontSize: '14px' }}>Messages d’exemple.</p>
          </main>
        </>
      )}
      {v.vE && (
        <>
          <main style={{ flex: '1', minHeight: '0', overflowY: 'auto', padding: '20px' }}>
            <h1
              style={{
                margin: '0 0 14px',
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: '900',
                fontStyle: 'italic',
                fontSize: '38px',
                lineHeight: '1',
                letterSpacing: '-0.04em',
              }}
            >
              Émissions enregistrées
            </h1>
            {v.aucun && (
              <>
                <p style={{ margin: '0', color: '#D6D7E0' }}>Elles apparaîtront ici dès que tu arrêtes l’enregistrement.</p>
              </>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {v.recs.map((e, i_e) => (
                <Fragment key={i_e}>
                  <div style={{ background: '#2A2B36', borderRadius: '16px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <label style={{ fontWeight: '600', fontSize: '15px' }}>
                      Nom de l’émission
                      <input
                        id={e.champ}
                        type="text"
                        value={e.nom}
                        onChange={e.renommer}
                        style={{
                          display: 'block',
                          boxSizing: 'border-box',
                          width: '100%',
                          minHeight: '48px',
                          marginTop: '4px',
                          padding: '0 14px',
                          border: '0',
                          borderRadius: '12px',
                          background: '#FFFFFF',
                          color: '#030304',
                          fontSize: '16px',
                          fontWeight: '400',
                        }}
                      />
                    </label>
                    <div style={{ color: '#D6D7E0' }}>{e.info}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                      <button
                        onClick={e.publier}
                        aria-pressed={e.publie}
                        style={{
                          minHeight: '46px',
                          padding: '0 20px',
                          border: '0',
                          borderRadius: '23px',
                          background: e.pFond,
                          color: '#030304',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        {e.pNom}
                      </button>
                      <button
                        onClick={e.supprimer}
                        style={{
                          minHeight: '46px',
                          padding: '0 20px',
                          border: '2px solid #FFFFFF',
                          borderRadius: '23px',
                          background: '#2A2B36',
                          color: '#FFFFFF',
                          fontWeight: '600',
                          fontSize: '15px',
                        }}
                      >
                        {e.sNom}
                      </button>
                    </div>
                  </div>
                </Fragment>
              ))}
            </div>
          </main>
        </>
      )}
      {v.vS && (
        <>
          <main style={{ flex: '1', minHeight: '0', overflowY: 'auto', padding: '18px 20px 20px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px 12px', marginBottom: '14px' }}>
              <h1 style={{ margin: '0', fontFamily: 'Montserrat, sans-serif', fontWeight: '800', fontSize: '22px' }}>Scènes</h1>
              {v.sAModif && (
                <>
                  <button
                    onClick={v.sModifier}
                    style={{
                      flex: 'none',
                      minHeight: '48px',
                      padding: '0 20px',
                      border: '0',
                      borderRadius: '12px',
                      fontWeight: '600',
                      fontSize: '16px',
                      background: '#3A3B48',
                      color: '#FFFFFF',
                    }}
                  >
                    Modifier « {v.sNom} »
                  </button>
                </>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
              {v.scenes.map((x, i_x) => (
                <Fragment key={i_x}>
                  <button
                    onClick={x.choisir}
                    aria-pressed={x.actif}
                    disabled={x.non}
                    aria-label={x.aide}
                    style={{
                      boxSizing: 'border-box',
                      minWidth: '0',
                      padding: '5px',
                      border: `3px solid ${x.cadre}`,
                      borderRadius: '16px',
                      background: '#2A2B36',
                      color: '#FFFFFF',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        boxSizing: 'border-box',
                        width: '100%',
                        aspectRatio: '16 / 9',
                        borderRadius: '9px',
                        overflow: 'hidden',
                        padding: '6px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: x.fond,
                        color: x.encre,
                        fontFamily: 'Montserrat, sans-serif',
                        fontWeight: '900',
                        fontStyle: 'italic',
                        fontSize: '15px',
                        lineHeight: '1.1',
                        letterSpacing: '-0.02em',
                        textAlign: 'center',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {x.dessin && (
                        <>
                          <svg
                            width="38"
                            height="38"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke={x.encre}
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d={x.icone} />
                          </svg>
                        </>
                      )}
                      {x.titre}
                    </span>
                    <span style={{ padding: '0 5px', fontWeight: '600', fontSize: '16px', lineHeight: '1.25', overflowWrap: 'anywhere' }}>{x.nom}</span>
                    <span style={{ padding: '0 5px 4px', fontSize: '14px', lineHeight: '1.25', color: x.etatC }}>{x.etat}</span>
                  </button>
                </Fragment>
              ))}
              <button
                onClick={v.sNouvelle}
                style={{
                  boxSizing: 'border-box',
                  minWidth: '0',
                  minHeight: '120px',
                  padding: '10px',
                  border: '2px dashed #FCC817',
                  borderRadius: '16px',
                  background: 'transparent',
                  color: '#FCC817',
                  fontWeight: '600',
                  fontSize: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FCC817" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M12 5V19M5 12H19" />
                </svg>
                Nouvelle scène
              </button>
            </div>
            {v.sEdition && (
              <>
                <div
                  role="group"
                  aria-label="Modifier la scène"
                  style={{
                    marginTop: '16px',
                    padding: '18px',
                    borderRadius: '16px',
                    background: '#2A2B36',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
                    gap: '16px',
                  }}
                >
                  <div>
                    <label htmlFor="scene-nom" style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>
                      Nom de la scène
                    </label>
                    <input
                      id="scene-nom"
                      type="text"
                      maxLength="40"
                      value={v.sNom}
                      onChange={v.sEcrireNom}
                      style={{
                        boxSizing: 'border-box',
                        width: '100%',
                        height: '48px',
                        padding: '0 14px',
                        border: '0',
                        borderRadius: '12px',
                        background: '#FFFFFF',
                        color: '#030304',
                        fontFamily: 'Poppins, sans-serif',
                        fontSize: '16px',
                      }}
                    />
                  </div>
                  <div>
                    <div style={{ fontWeight: '600', marginBottom: '6px' }}>Image</div>
                    <div role="group" aria-label="Image de la scène" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {v.sImages.map((c, i_c) => (
                        <Fragment key={i_c}>
                          <button
                            onClick={c.choisir}
                            aria-pressed={c.actif}
                            disabled={c.non}
                            style={{
                              minHeight: '44px',
                              padding: '0 16px',
                              border: '0',
                              borderRadius: '22px',
                              background: c.fond,
                              color: c.texte,
                              fontWeight: '600',
                              fontSize: '15px',
                            }}
                          >
                            {c.nom}
                          </button>
                        </Fragment>
                      ))}
                    </div>
                  </div>
                  {v.sEcranOui && (
                    <>
                      <div>
                        <label htmlFor="scene-titre" style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>
                          Grand titre
                        </label>
                        <input
                          id="scene-titre"
                          type="text"
                          maxLength="60"
                          value={v.sTitre}
                          onChange={v.sEcrireTitre}
                          style={{
                            boxSizing: 'border-box',
                            width: '100%',
                            height: '48px',
                            padding: '0 14px',
                            border: '0',
                            borderRadius: '12px',
                            background: '#FFFFFF',
                            color: '#030304',
                            fontFamily: 'Poppins, sans-serif',
                            fontSize: '16px',
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="scene-texte" style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>
                          Petit texte
                        </label>
                        <input
                          id="scene-texte"
                          type="text"
                          maxLength="120"
                          value={v.sTexte}
                          onChange={v.sEcrireTexte}
                          style={{
                            boxSizing: 'border-box',
                            width: '100%',
                            height: '48px',
                            padding: '0 14px',
                            border: '0',
                            borderRadius: '12px',
                            background: '#FFFFFF',
                            color: '#030304',
                            fontFamily: 'Poppins, sans-serif',
                            fontSize: '16px',
                          }}
                        />
                      </div>
                      <div>
                        <div style={{ fontWeight: '600', marginBottom: '6px' }}>Couleur</div>
                        <div role="group" aria-label="Couleur du carton" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {v.sCouleurs.map((c, i_c) => (
                            <Fragment key={i_c}>
                              <button
                                onClick={c.choisir}
                                aria-pressed={c.actif}
                                disabled={c.non}
                                style={{
                                  minHeight: '44px',
                                  padding: '0 16px',
                                  border: '0',
                                  borderRadius: '22px',
                                  background: c.fond,
                                  color: c.texte,
                                  fontWeight: '600',
                                  fontSize: '15px',
                                }}
                              >
                                {c.nom}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                  {v.sCameraOui && (
                    <>
                      <div>
                        <div style={{ fontWeight: '600', marginBottom: '6px' }}>Bande</div>
                        <div role="group" aria-label="Bande de la scène" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {v.sBandes.map((c, i_c) => (
                            <Fragment key={i_c}>
                              <button
                                onClick={c.choisir}
                                aria-pressed={c.actif}
                                disabled={c.non}
                                style={{
                                  minHeight: '44px',
                                  padding: '0 16px',
                                  border: '0',
                                  borderRadius: '22px',
                                  background: c.fond,
                                  color: c.texte,
                                  fontWeight: '600',
                                  fontSize: '15px',
                                }}
                              >
                                {c.nom}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                  {v.sImageOui && (
                    <>
                      <div>
                        <div style={{ fontWeight: '600', marginBottom: '6px' }}>Logo</div>
                        <div role="group" aria-label="Logo sur l’image" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {v.sLogos.map((c, i_c) => (
                            <Fragment key={i_c}>
                              <button
                                onClick={c.choisir}
                                aria-pressed={c.actif}
                                disabled={c.non}
                                style={{
                                  minHeight: '44px',
                                  padding: '0 16px',
                                  border: '0',
                                  borderRadius: '22px',
                                  background: c.fond,
                                  color: c.texte,
                                  fontWeight: '600',
                                  fontSize: '15px',
                                }}
                              >
                                {c.nom}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontWeight: '600', marginBottom: '6px' }}>Mention</div>
                        <div role="group" aria-label="Mention de la scène" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {v.sMentions.map((c, i_c) => (
                            <Fragment key={i_c}>
                              <button
                                onClick={c.choisir}
                                aria-pressed={c.actif}
                                disabled={c.non}
                                style={{
                                  minHeight: '44px',
                                  padding: '0 16px',
                                  border: '0',
                                  borderRadius: '22px',
                                  background: c.fond,
                                  color: c.texte,
                                  fontWeight: '600',
                                  fontSize: '15px',
                                }}
                              >
                                {c.nom}
                              </button>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                  <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    <button
                      onClick={v.sFermer}
                      style={{
                        minHeight: '48px',
                        padding: '0 20px',
                        border: '0',
                        borderRadius: '12px',
                        fontWeight: '600',
                        fontSize: '16px',
                        background: '#FCC817',
                        color: '#030304',
                      }}
                    >
                      Terminer
                    </button>
                    <button
                      onClick={v.sSupprimer}
                      style={{
                        minHeight: '48px',
                        padding: '0 20px',
                        border: '0',
                        borderRadius: '12px',
                        fontWeight: '600',
                        fontSize: '16px',
                        background: '#3A3B48',
                        color: '#FFFFFF',
                      }}
                    >
                      Supprimer cette scène
                    </button>
                  </div>
                </div>
              </>
            )}
          </main>
          <div style={{ flex: 'none', padding: '12px 20px', background: '#030304' }}>
            <button
              onClick={v.passer}
              disabled={v.pareil}
              aria-label={v.passerAide}
              style={{
                boxSizing: 'border-box',
                width: '100%',
                minHeight: '54px',
                padding: '0 16px',
                border: '0',
                borderRadius: '14px',
                background: v.passerFond,
                color: v.passerTexte,
                fontWeight: '600',
                fontSize: '17px',
              }}
            >
              {v.passerNom}
            </button>
            <div aria-live="polite" style={{ marginTop: '6px', fontSize: '14px', lineHeight: '1.35', color: '#D6D7E0' }}>
              {v.effet}
            </div>
          </div>
        </>
      )}
      <nav
        aria-label="Régie"
        style={{
          flex: 'none',
          background: '#1B1C25',
          display: 'grid',
          gridTemplateColumns: `repeat(${v.onglets.length}, minmax(0, 1fr))`,
          padding: '8px 6px calc(12px + env(safe-area-inset-bottom))',
        }}
      >
        {v.onglets.map((o, i_o) => (
          <Fragment key={i_o}>
            <button
              onClick={o.aller}
              aria-pressed={o.actif}
              style={{
                border: '0',
                background: 'transparent',
                color: o.c,
                minHeight: '56px',
                padding: '0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                fontSize: '13px',
                fontWeight: '600',
              }}
            >
              <svg
                aria-hidden="true"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke={o.c}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={o.d} />
              </svg>
              {o.nom}
            </button>
          </Fragment>
        ))}
      </nav>
    </div>
  );
}
