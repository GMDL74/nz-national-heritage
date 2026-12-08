"""Shared HTML asset-reference checks for the local static archive.

This deliberately supports the project's restricted local srcset syntax,
not the entire WHATWG image candidate grammar. External/data URLs,
embedded commas and ambiguous descriptors are not permitted in srcset.
"""
import re
from urllib.parse import urlsplit, unquote

def image_candidates(value):
    if not isinstance(value,str) or not value.strip():
        raise ValueError('Empty responsive image candidate list')
    candidates=[]
    descriptors=set()
    urls=set()
    kinds=set()
    for part in value.split(','):
        fields=part.split()
        if not 1<=len(fields)<=2:
            raise ValueError('Invalid responsive image candidate')
        url=fields[0]
        u=urlsplit(url)
        if (u.scheme or u.netloc or u.query or u.fragment or not u.path
                or '\\' in unquote(u.path)
                or not re.fullmatch(r'[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp|avif)',u.path,re.I)
                or url in urls):
            raise ValueError('Unsafe or duplicate responsive image URL')
        urls.add(url)
        descriptor=fields[1] if len(fields)==2 else '1x'
        if re.fullmatch(r'[1-9][0-9]*w',descriptor):
            kind='w'
            number=int(descriptor[:-1])
        elif re.fullmatch(r'(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)x',descriptor):
            from decimal import Decimal
            kind='x'
            number=Decimal(descriptor[:-1])
            if number<=0:
                raise ValueError('Invalid responsive image density')
        else:
            raise ValueError('Invalid responsive image descriptor')
        key=(kind,number)
        if key in descriptors:
            raise ValueError('Duplicate responsive image descriptor')
        descriptors.add(key)
        kinds.add(kind)
        candidates.append(url)
    if len(kinds)>1:
        raise ValueError('Mixed responsive image descriptor types')
    return candidates

def html_references(attrs):
    """Yield ordinary links and each responsive image candidate separately."""
    for key,value in attrs:
        if key in ('href','src','action') and value:
            yield value
        elif key=='srcset':
            yield from image_candidates(value)
